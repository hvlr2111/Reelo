import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";

const mocks = vi.hoisted(() => {
  process.env.DATABASE_URL =
    "postgresql://test:test@localhost:5432/reelo_test?schema=public";
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";

  return {
    prisma: {
      $queryRaw: vi.fn(),
      follow: { findMany: vi.fn() },
    },
  };
});

vi.mock("../lib/prisma", () => ({ prisma: mocks.prisma }));

import { app } from "../app";

function sessionCookie(userId = "viewer-1"): string {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    audience: "reelo-web",
    issuer: "reelo-api",
  });
  return `reelo_session=${token}`;
}

function userRow(
  id: string,
  username: string,
  rank: number,
  followersCount = 0,
) {
  return {
    id,
    username,
    avatarUrl: null,
    bio: "A creator bio",
    followersCount,
    rank,
  };
}

describe("search routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$queryRaw.mockResolvedValue([]);
    mocks.prisma.follow.findMany.mockResolvedValue([]);
  });

  it("strips @ and # prefixes and rejects queries shorter than two characters", async () => {
    mocks.prisma.$queryRaw.mockResolvedValueOnce([userRow("u1", "alex", 0)]);
    const userResults = await request(app).get("/search/users?q=%40alex");
    const invalidUser = await request(app).get("/search/users?q=%40a");
    const invalidTag = await request(app).get("/search/hashtags?q=%23x");

    expect(userResults.status).toBe(200);
    expect(invalidUser.status).toBe(400);
    expect(invalidTag.status).toBe(400);
    expect(mocks.prisma.$queryRaw.mock.calls[0]?.[0].values).toContain(
      "%alex%",
    );
  });

  it("escapes percent and underscore as literal search characters", async () => {
    await request(app).get("/search/users?q=%25x");
    const percentQuery = mocks.prisma.$queryRaw.mock.calls[0]?.[0];
    await request(app).get("/search/hashtags?q=_x");
    const underscoreQuery = mocks.prisma.$queryRaw.mock.calls[1]?.[0];

    expect(percentQuery.values).toContain("%!%x%");
    expect(underscoreQuery.values).toContain("%!_x%");
  });

  it("returns exact, prefix, then contains-ranked users without private fields", async () => {
    mocks.prisma.$queryRaw.mockResolvedValueOnce([
      userRow("exact", "sam", 0),
      userRow("prefix", "samwise", 1, 2),
      userRow("contains", "samantha", 2, 5),
    ]);

    const response = await request(app).get("/search/users?q=sam");

    expect(response.status).toBe(200);
    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([
      "exact",
      "prefix",
      "contains",
    ]);
    expect(response.body.items[0]).toMatchObject({
      followersCount: 0,
      isFollowing: false,
      isSelf: false,
    });
    expect(response.body.items[0]).not.toHaveProperty("email");
    expect(response.body.items[0]).not.toHaveProperty("passwordHash");
    expect(mocks.prisma.$queryRaw.mock.calls[0]?.[0].sql).toContain(
      'ORDER BY "rank" ASC, "followersCount" DESC, "username" ASC, "id" ASC',
    );
  });

  it("uses a stable cursor without returning the same user on later pages", async () => {
    mocks.prisma.$queryRaw
      .mockResolvedValueOnce([
        userRow("u1", "alex", 1, 8),
        userRow("u2", "alexa", 2, 3),
      ])
      .mockResolvedValueOnce([userRow("u3", "malex", 2, 2)]);

    const first = await request(app).get("/search/users?q=alex&limit=1");
    const second = await request(app).get(
      `/search/users?q=alex&limit=1&cursor=${encodeURIComponent(first.body.nextCursor)}`,
    );

    expect(first.body.items.map((item: { id: string }) => item.id)).toEqual([
      "u1",
    ]);
    expect(second.body.items.map((item: { id: string }) => item.id)).toEqual([
      "u3",
    ]);
    expect(second.body.items[0].id).not.toBe(first.body.items[0].id);
    expect(mocks.prisma.$queryRaw.mock.calls[1]?.[0].sql).toContain(
      '"followersCount" <',
    );
  });

  it("returns following state for authenticated users and supports guest hashtag search", async () => {
    mocks.prisma.$queryRaw
      .mockResolvedValueOnce([userRow("u1", "alex", 0)])
      .mockResolvedValueOnce([
        { id: "h1", name: "alexis", postsCount: 4, rank: 1 },
      ]);
    mocks.prisma.follow.findMany.mockResolvedValue([{ followingId: "u1" }]);

    const users = await request(app)
      .get("/search/users?q=alex")
      .set("Cookie", sessionCookie());
    const hashtags = await request(app).get("/search/hashtags?q=%23alex");

    expect(users.status).toBe(200);
    expect(users.body.items[0]).toMatchObject({
      id: "u1",
      isFollowing: true,
      isSelf: false,
    });
    expect(hashtags.status).toBe(200);
    expect(hashtags.body.items).toEqual([{ name: "alexis", postsCount: 4 }]);
  });
});
