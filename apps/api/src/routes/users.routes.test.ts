import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../app";

const mocks = vi.hoisted(() => {
  process.env.DATABASE_URL =
    "postgresql://test:test@localhost:5432/reelo_test?schema=public";
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  process.env.WEB_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";

  const follow = {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
  };
  const notification = {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    createMany: vi.fn(),
    deleteMany: vi.fn(),
  };
  return {
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    follow,
    notification,
    transaction: { follow, notification },
    post: {
      findMany: vi.fn(),
    },
  };
});

vi.mock("../lib/prisma", () => ({
  prisma: {
    $transaction: (
      callback: (transaction: typeof mocks.transaction) => unknown,
    ) => callback(mocks.transaction),
    user: mocks.user,
    follow: mocks.follow,
    post: mocks.post,
  },
}));

const target = { id: "creator-1" };
const profile = {
  id: "creator-1",
  username: "creator",
  bio: null,
  avatarUrl: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  _count: { posts: 0, followers: 0, following: 0 },
};

function sessionCookie(userId = "viewer-1"): string {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    audience: "reelo-web",
    issuer: "reelo-api",
  });
  return `reelo_session=${token}`;
}

describe("user profile and follow routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.notification.findMany.mockResolvedValue([]);
    mocks.notification.createMany.mockResolvedValue({ count: 1 });
    mocks.notification.findUnique.mockResolvedValue({ id: "notification-1" });
  });

  it("makes following idempotent and returns the current follower count", async () => {
    mocks.user.findUnique.mockResolvedValue(target);
    mocks.follow.upsert.mockResolvedValue({});
    mocks.follow.count.mockResolvedValue(1);

    const first = await request(app)
      .post("/users/creator-1/follow")
      .set("Cookie", sessionCookie());
    const second = await request(app)
      .post("/users/creator-1/follow")
      .set("Cookie", sessionCookie());

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ isFollowing: true, followersCount: 1 });
    expect(mocks.follow.upsert).toHaveBeenCalledTimes(2);
  });

  it("makes unfollowing idempotent", async () => {
    mocks.user.findUnique.mockResolvedValue(target);
    mocks.follow.deleteMany.mockResolvedValue({ count: 0 });
    mocks.follow.count.mockResolvedValue(0);

    const first = await request(app)
      .delete("/users/creator-1/follow")
      .set("Cookie", sessionCookie());
    const second = await request(app)
      .delete("/users/creator-1/follow")
      .set("Cookie", sessionCookie());

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ isFollowing: false, followersCount: 0 });
    expect(mocks.follow.deleteMany).toHaveBeenCalledTimes(2);
  });

  it("rejects following yourself", async () => {
    const response = await request(app)
      .post("/users/viewer-1/follow")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("You cannot follow yourself.");
    expect(mocks.user.findUnique).not.toHaveBeenCalled();
  });

  it("returns a cursor for the next followers page", async () => {
    mocks.user.findFirst.mockResolvedValue(profile);
    mocks.follow.findMany
      .mockResolvedValueOnce([
        {
          followerId: "follower-1",
          follower: {
            id: "follower-1",
            username: "first",
            avatarUrl: null,
          },
        },
        {
          followerId: "follower-2",
          follower: {
            id: "follower-2",
            username: "second",
            avatarUrl: null,
          },
        },
        {
          followerId: "follower-3",
          follower: {
            id: "follower-3",
            username: "third",
            avatarUrl: null,
          },
        },
      ])
      .mockResolvedValueOnce([]);

    const response = await request(app)
      .get("/users/creator/followers?limit=2")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(response.body.items).toHaveLength(2);
    expect(response.body.items[0].isFollowing).toBe(false);
    expect(response.body.nextCursor).toBe("follower-2");
  });

  it("includes video duration in profile post thumbnails", async () => {
    mocks.user.findFirst.mockResolvedValue(profile);
    mocks.post.findMany.mockResolvedValue([
      {
        id: "video-1",
        mediaUrl:
          "https://res.cloudinary.com/test-cloud/video/upload/video-1.mp4",
        thumbnailUrl:
          "https://res.cloudinary.com/test-cloud/image/upload/video-1.jpg",
        mediaType: "VIDEO",
        duration: 24,
        _count: { likes: 3, comments: 4 },
        likes: [],
      },
    ]);

    const response = await request(app).get("/users/creator/posts");

    expect(response.status).toBe(200);
    expect(response.body.items[0]).toMatchObject({
      id: "video-1",
      mediaType: "VIDEO",
      duration: 24,
      likesCount: 3,
      commentsCount: 4,
      likedByMe: false,
    });
  });
});
