import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";

const mocks = vi.hoisted(() => {
  process.env.DATABASE_URL =
    "postgresql://test:test@localhost:5432/reelo_test?schema=public";
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  process.env.WEB_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";

  const tx = {
    post: { findUnique: vi.fn() },
    like: { upsert: vi.fn(), deleteMany: vi.fn(), count: vi.fn() },
    comment: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    notification: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    follow: { findMany: vi.fn() },
  };

  return {
    tx,
    prisma: {
      $transaction: vi.fn(),
      post: { findUnique: vi.fn() },
      like: { findMany: vi.fn() },
      comment: { findMany: vi.fn() },
      follow: { findMany: vi.fn() },
      notification: { findUnique: vi.fn(), count: vi.fn() },
    },
  };
});

vi.mock("../lib/prisma", () => ({ prisma: mocks.prisma }));

import { app } from "../app";

const createdAt = new Date("2026-12-01T10:00:00.000Z");
const commentAuthor = {
  id: "viewer-1",
  username: "viewer",
  avatarUrl: null,
};

function sessionCookie(userId = "viewer-1"): string {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    audience: "reelo-web",
    issuer: "reelo-api",
  });
  return `reelo_session=${token}`;
}

describe("likes and comments routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof mocks.tx) => unknown) =>
        callback(mocks.tx),
    );
    mocks.tx.post.findUnique.mockResolvedValue({
      id: "post-1",
      authorId: "owner",
    });
    mocks.prisma.post.findUnique.mockResolvedValue({ id: "post-1" });
    mocks.tx.like.count.mockResolvedValue(1);
    mocks.tx.comment.create.mockResolvedValue({
      id: "comment-1",
      text: "A nice moment",
      userId: "viewer-1",
      createdAt,
      user: commentAuthor,
    });
    mocks.tx.notification.findUnique.mockResolvedValue({
      id: "notification-1",
    });
    mocks.tx.notification.findMany.mockResolvedValue([]);
    mocks.tx.notification.createMany.mockResolvedValue({ count: 1 });
  });

  it("makes likes idempotent and returns the persisted count", async () => {
    mocks.tx.notification.createMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const first = await request(app)
      .post("/posts/post-1/like")
      .set("Cookie", sessionCookie());
    const second = await request(app)
      .post("/posts/post-1/like")
      .set("Cookie", sessionCookie());

    expect(first.status).toBe(200);
    expect(second.body).toEqual({ liked: true, likesCount: 1 });
    expect(mocks.tx.like.upsert).toHaveBeenCalledTimes(2);
    expect(mocks.tx.notification.createMany).toHaveBeenCalledTimes(2);
    expect(mocks.tx.notification.createMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: "like_viewer-1_post-1",
          actorId: "viewer-1",
          postId: "post-1",
          type: "LIKE",
          userId: "owner",
        }),
        skipDuplicates: true,
      }),
    );
  });

  it("does not create a notification for a self-like", async () => {
    mocks.tx.post.findUnique.mockResolvedValue({
      id: "post-1",
      authorId: "viewer-1",
    });

    const response = await request(app)
      .post("/posts/post-1/like")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(mocks.tx.notification.createMany).not.toHaveBeenCalled();
  });

  it("makes unlike idempotent and removes the like notification", async () => {
    mocks.tx.like.count.mockResolvedValue(0);
    const first = await request(app)
      .delete("/posts/post-1/like")
      .set("Cookie", sessionCookie());
    const second = await request(app)
      .delete("/posts/post-1/like")
      .set("Cookie", sessionCookie());

    expect(first.status).toBe(200);
    expect(second.body).toEqual({ liked: false, likesCount: 0 });
    expect(mocks.tx.like.deleteMany).toHaveBeenCalledTimes(2);
    expect(mocks.tx.notification.deleteMany).toHaveBeenCalledWith({
      where: { type: "LIKE", actorId: "viewer-1", postId: "post-1" },
    });
  });

  it("returns cursor-paginated users who liked a post", async () => {
    mocks.prisma.like.findMany.mockResolvedValue([
      {
        userId: "user-2",
        createdAt,
        user: { id: "user-2", username: "second", avatarUrl: null },
      },
      {
        userId: "user-1",
        createdAt: new Date("2026-12-01T09:00:00.000Z"),
        user: { id: "user-1", username: "first", avatarUrl: null },
      },
    ]);
    mocks.prisma.follow.findMany.mockResolvedValue([{ followingId: "user-2" }]);

    const response = await request(app)
      .get("/posts/post-1/likes?limit=1")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      {
        id: "user-2",
        username: "second",
        avatarUrl: null,
        isFollowing: true,
      },
    ]);
    expect(response.body.nextCursor).toEqual(expect.any(String));
  });

  it("trims comment text, returns the comment and creates its notification", async () => {
    const response = await request(app)
      .post("/posts/post-1/comments")
      .set("Cookie", sessionCookie())
      .send({ text: "  A nice moment  " });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: "comment-1",
      text: "A nice moment",
      author: commentAuthor,
      isMine: true,
    });
    expect(mocks.tx.comment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { postId: "post-1", userId: "viewer-1", text: "A nice moment" },
      }),
    );
    expect(mocks.tx.notification.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: "viewer-1",
          commentId: "comment-1",
          postId: "post-1",
          type: "COMMENT",
          userId: "owner",
        }),
        skipDuplicates: true,
      }),
    );
  });

  it("rejects empty and overlong comments", async () => {
    const empty = await request(app)
      .post("/posts/post-1/comments")
      .set("Cookie", sessionCookie())
      .send({ text: "  \n " });
    const tooLong = await request(app)
      .post("/posts/post-1/comments")
      .set("Cookie", sessionCookie())
      .send({ text: "a".repeat(501) });

    expect(empty.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(mocks.tx.comment.create).not.toHaveBeenCalled();
  });

  it("allows deleting a comment as its author or the post author", async () => {
    mocks.tx.comment.findUnique
      .mockResolvedValueOnce({
        id: "comment-1",
        userId: "viewer-1",
        post: { authorId: "owner" },
      })
      .mockResolvedValueOnce({
        id: "comment-2",
        userId: "someone-else",
        post: { authorId: "viewer-1" },
      });

    const asCommentAuthor = await request(app)
      .delete("/comments/comment-1")
      .set("Cookie", sessionCookie());
    const asPostAuthor = await request(app)
      .delete("/comments/comment-2")
      .set("Cookie", sessionCookie());

    expect(asCommentAuthor.status).toBe(204);
    expect(asPostAuthor.status).toBe(204);
    expect(mocks.tx.notification.deleteMany).toHaveBeenCalledTimes(2);
    expect(mocks.tx.comment.delete).toHaveBeenCalledTimes(2);
  });

  it("forbids another user from deleting a comment", async () => {
    mocks.tx.comment.findUnique.mockResolvedValue({
      id: "comment-1",
      userId: "comment-author",
      post: { authorId: "post-author" },
    });

    const response = await request(app)
      .delete("/comments/comment-1")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(403);
    expect(mocks.tx.comment.delete).not.toHaveBeenCalled();
  });

  it("requires authentication for like, comment creation, and deletion", async () => {
    const like = await request(app).post("/posts/post-1/like");
    const comment = await request(app)
      .post("/posts/post-1/comments")
      .send({ text: "Hello" });
    const remove = await request(app).delete("/comments/comment-1");

    expect(like.status).toBe(401);
    expect(comment.status).toBe(401);
    expect(remove.status).toBe(401);
  });
});
