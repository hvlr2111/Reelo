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

  const notification = {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
  };
  const transactionNotification = {
    ...notification,
    findMany: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
  };

  return {
    notification,
    transactionNotification,
    follow: { findMany: vi.fn() },
    transaction: { notification: transactionNotification },
    prisma: {
      notification,
      follow: { findMany: vi.fn() },
      $transaction: vi.fn(),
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

describe("notifications routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof mocks.transaction) => unknown) =>
        callback(mocks.transaction),
    );
    mocks.notification.count.mockResolvedValue(0);
    mocks.transactionNotification.updateMany.mockResolvedValue({ count: 1 });
    mocks.transactionNotification.findMany.mockResolvedValue([]);
    mocks.prisma.follow.findMany.mockResolvedValue([]);
  });

  it("requires authentication for listing, unread count, and marking read", async () => {
    const list = await request(app).get("/notifications");
    const count = await request(app).get("/notifications/unread-count");
    const read = await request(app).patch("/notifications/read").send({});

    expect(list.status).toBe(401);
    expect(count.status).toBe(401);
    expect(read.status).toBe(401);
  });

  it("returns notification items and following status without exposing private fields", async () => {
    const createdAt = new Date("2026-12-20T08:00:00.000Z");
    mocks.notification.findMany.mockResolvedValue([
      {
        id: "notification-1",
        type: "NEW_FOLLOWER",
        read: false,
        createdAt,
        actor: { id: "actor-1", username: "alex", avatarUrl: null },
        post: null,
      },
    ]);
    mocks.prisma.follow.findMany.mockResolvedValue([
      { followingId: "actor-1" },
    ]);

    const response = await request(app)
      .get("/notifications")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(200);
    expect(response.body.items[0]).toEqual({
      id: "notification-1",
      type: "NEW_FOLLOWER",
      read: false,
      createdAt: createdAt.toISOString(),
      actor: { id: "actor-1", username: "alex", avatarUrl: null },
      post: null,
      isFollowing: true,
    });
  });

  it("returns unread counts and marks all notifications read", async () => {
    mocks.notification.count.mockResolvedValueOnce(3).mockResolvedValueOnce(0);

    const before = await request(app)
      .get("/notifications/unread-count")
      .set("Cookie", sessionCookie());
    const after = await request(app)
      .patch("/notifications/read")
      .set("Cookie", sessionCookie())
      .send({});

    expect(before.body).toEqual({ count: 3 });
    expect(after.body).toEqual({ count: 0 });
    expect(mocks.transactionNotification.updateMany).toHaveBeenCalledWith({
      where: { userId: "viewer-1", read: false },
      data: { read: true },
    });
  });

  it("rejects attempts to mark another user's notification as read", async () => {
    mocks.transactionNotification.findMany.mockResolvedValue([
      { id: "foreign-notification", userId: "someone-else" },
    ]);

    const response = await request(app)
      .patch("/notifications/read")
      .set("Cookie", sessionCookie())
      .send({ ids: ["foreign-notification"] });

    expect(response.status).toBe(403);
    expect(mocks.transactionNotification.updateMany).not.toHaveBeenCalled();
  });
});
