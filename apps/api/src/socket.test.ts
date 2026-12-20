import { createServer } from "node:http";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import jwt from "jsonwebtoken";
import { io as createClient } from "socket.io-client";
import type { Socket } from "socket.io-client";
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

  const transaction = {
    post: { findUnique: vi.fn() },
    like: { upsert: vi.fn(), count: vi.fn() },
    notification: { findUnique: vi.fn(), createMany: vi.fn() },
  };
  return {
    transaction,
    prisma: {
      $transaction: vi.fn(),
      notification: { findUnique: vi.fn(), count: vi.fn() },
      follow: { findUnique: vi.fn() },
    },
  };
});

vi.mock("./lib/prisma", () => ({ prisma: mocks.prisma }));

import { app } from "./app";
import { closeSocket, initSocket } from "./socket";

let server: ReturnType<typeof createServer>;
let baseUrl = "";
let ownerSocket: Socket | undefined;
let otherSocket: Socket | undefined;

function sessionCookie(userId: string): string {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    audience: "reelo-web",
    issuer: "reelo-api",
  });
  return `reelo_session=${token}`;
}

function connectSocket(cookie?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const client = createClient(baseUrl, {
      transports: ["websocket"],
      reconnection: false,
      extraHeaders: cookie ? { Cookie: cookie } : {},
    });
    const timeout = setTimeout(
      () => reject(new Error("Socket connection timed out.")),
      3_000,
    );
    client.once("connect", () => {
      clearTimeout(timeout);
      resolve(client);
    });
    client.once("connect_error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

function nextEvent<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => socket.once(event, resolve));
}

describe("Socket.IO notifications", () => {
  beforeAll(async () => {
    server = createServer(app);
    initSocket(server);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Unable to read the test server address.");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof mocks.transaction) => unknown) =>
        callback(mocks.transaction),
    );
    mocks.transaction.post.findUnique.mockResolvedValue({
      id: "post-1",
      authorId: "owner",
    });
    mocks.transaction.notification.findUnique.mockResolvedValue({
      id: "like_viewer_post-1",
    });
    mocks.transaction.notification.createMany.mockResolvedValue({ count: 1 });
    mocks.transaction.like.upsert.mockResolvedValue({});
    mocks.transaction.like.count.mockResolvedValue(1);
    mocks.prisma.notification.findUnique.mockResolvedValue({
      id: "like_viewer_post-1",
      type: "LIKE",
      read: false,
      createdAt: new Date("2026-12-20T08:00:00.000Z"),
      userId: "owner",
      actor: { id: "viewer", username: "alex", avatarUrl: null },
      post: { id: "post-1", thumbnailUrl: "https://example.test/thumb.jpg" },
    });
    mocks.prisma.notification.count.mockResolvedValue(1);
  });

  afterAll(async () => {
    ownerSocket?.disconnect();
    otherSocket?.disconnect();
    await closeSocket();
  });

  it("rejects unauthenticated socket connections", async () => {
    await expect(connectSocket()).rejects.toMatchObject({
      message: "unauthorized",
    });
  });

  it("sends a new notification only to the post owner's user room", async () => {
    ownerSocket = await connectSocket(sessionCookie("owner"));
    otherSocket = await connectSocket(sessionCookie("other-user"));
    const ownerNotification = nextEvent<Record<string, unknown>>(
      ownerSocket,
      "notification:new",
    );
    const ownerUnreadCount = nextEvent<{ count: number }>(
      ownerSocket,
      "notification:unread-count",
    );
    let otherUserReceived = false;
    otherSocket.on("notification:new", () => {
      otherUserReceived = true;
    });

    const response = await request(app)
      .post("/posts/post-1/like")
      .set("Cookie", sessionCookie("viewer"));
    const notification = await ownerNotification;
    const unreadCount = await ownerUnreadCount;

    expect(response.status).toBe(200);
    expect(notification).toMatchObject({
      id: "like_viewer_post-1",
      type: "LIKE",
      actor: { username: "alex" },
      post: { id: "post-1" },
    });
    expect(unreadCount).toEqual({ count: 1 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(otherUserReceived).toBe(false);
  });
});
