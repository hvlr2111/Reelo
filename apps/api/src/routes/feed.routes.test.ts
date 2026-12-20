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

  return {
    follow: { findMany: vi.fn() },
    post: { findMany: vi.fn() },
  };
});

vi.mock("../lib/prisma", () => ({
  prisma: {
    follow: mocks.follow,
    post: mocks.post,
  },
}));

import { app } from "../app";

const timestamp = new Date("2026-12-01T10:00:00.000Z");
const authors = {
  self: { id: "self", username: "self_user", avatarUrl: null },
  followed: { id: "followed", username: "followed_user", avatarUrl: null },
  other: { id: "other", username: "other_user", avatarUrl: null },
};

function post(
  id: string,
  author: (typeof authors)[keyof typeof authors],
  createdAt = timestamp,
  tag?: string,
) {
  return {
    id,
    mediaUrl: `https://res.cloudinary.com/test/image/upload/${id}.jpg`,
    thumbnailUrl: null,
    mediaType: "IMAGE",
    width: 800,
    height: 1000,
    duration: null,
    caption: tag ? `#${tag}` : null,
    createdAt,
    author,
    _count: { likes: 1, comments: 2 },
    likes: [],
    tag,
  };
}

function sessionCookie(userId = "self"): string {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    audience: "reelo-web",
    issuer: "reelo-api",
  });
  return `reelo_session=${token}`;
}

function cursorFrom(response: request.Response): string {
  const cursor: unknown = response.body.nextCursor;
  if (typeof cursor !== "string") {
    throw new Error("Expected the response to include a cursor.");
  }
  return cursor;
}

describe("feed routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.follow.findMany.mockResolvedValue([{ followingId: "followed" }]);
  });

  it("returns no duplicates or gaps across compound-cursor pages with tied timestamps", async () => {
    const records = [
      post("post-e", authors.self),
      post("post-d", authors.followed),
      post("post-c", authors.self),
      post("post-b", authors.followed),
      post("post-a", authors.self),
    ];
    mocks.post.findMany.mockImplementation(
      async (args: {
        where: {
          authorId: { in: string[] };
          OR?: Array<
            | { createdAt: { lt: Date } }
            | { createdAt: Date; id: { lt: string } }
          >;
        };
        take: number;
      }) => {
        const cursorDate = args.where.OR?.[0]?.createdAt.lt;
        const cursorId = args.where.OR?.[1]?.id.lt;
        return records
          .filter((record) => args.where.authorId.in.includes(record.author.id))
          .filter(
            (record) =>
              !cursorDate ||
              record.createdAt < cursorDate ||
              (record.createdAt.getTime() === cursorDate.getTime() &&
                record.id < (cursorId ?? "")),
          )
          .sort((a, b) => b.id.localeCompare(a.id))
          .slice(0, args.take);
      },
    );

    const first = await request(app)
      .get("/feed?limit=2")
      .set("Cookie", sessionCookie());
    const second = await request(app)
      .get(`/feed?limit=2&cursor=${encodeURIComponent(cursorFrom(first))}`)
      .set("Cookie", sessionCookie());
    const third = await request(app)
      .get(`/feed?limit=2&cursor=${encodeURIComponent(cursorFrom(second))}`)
      .set("Cookie", sessionCookie());
    const allIds = [
      ...first.body.items,
      ...second.body.items,
      ...third.body.items,
    ].map((item) => item.id);

    expect(first.status).toBe(200);
    expect(allIds).toEqual(["post-e", "post-d", "post-c", "post-b", "post-a"]);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(third.body.nextCursor).toBeNull();
  });

  it("only returns followed creators and the current user's own posts", async () => {
    mocks.post.findMany.mockResolvedValue([
      post("self-post", authors.self),
      post("followed-post", authors.followed),
    ]);

    const response = await request(app)
      .get("/feed")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(
      response.body.items.map(
        (item: { author: { id: string } }) => item.author.id,
      ),
    ).toEqual(["self", "followed"]);
    expect(mocks.post.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { authorId: { in: ["self", "followed"] } },
      }),
    );
  });

  it("includes video playback metadata in feed items", async () => {
    const video = {
      ...post("video-post", authors.other),
      mediaUrl: "https://res.cloudinary.com/test/video/upload/video-post.mp4",
      thumbnailUrl:
        "https://res.cloudinary.com/test/image/upload/video-post.jpg",
      mediaType: "VIDEO",
      width: 720,
      height: 1280,
      duration: 24,
    };
    mocks.post.findMany.mockResolvedValue([video]);

    const response = await request(app)
      .get("/explore")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(response.body.items[0]).toMatchObject({
      id: "video-post",
      mediaType: "VIDEO",
      width: 720,
      height: 1280,
      duration: 24,
      thumbnailUrl: video.thumbnailUrl,
    });
  });

  it("requires authentication for the following feed", async () => {
    const response = await request(app).get("/feed");
    expect(response.status).toBe(401);
  });

  it("excludes the current user from explore candidates", async () => {
    mocks.post.findMany.mockResolvedValue([post("other-post", authors.other)]);

    const response = await request(app)
      .get("/explore")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(mocks.post.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          authorId: { notIn: ["self", "followed"] },
        }),
      }),
    );
    expect(
      response.body.items.every(
        (item: { author: { id: string } }) => item.author.id !== "self",
      ),
    ).toBe(true);
  });

  it("filters tag posts by the normalized hashtag", async () => {
    mocks.post.findMany.mockImplementation(
      async (args: {
        where: { hashtags: { some: { hashtag: { name: string } } } };
      }) =>
        args.where.hashtags.some.hashtag.name === "reelo"
          ? [post("tag-post", authors.other, timestamp, "reelo")]
          : [],
    );

    const response = await request(app).get("/tags/Reelo/posts");

    expect(response.status).toBe(200);
    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([
      "tag-post",
    ]);
    expect(mocks.post.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          hashtags: { some: { hashtag: { name: "reelo" } } },
        }),
      }),
    );
  });
});
