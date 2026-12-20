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
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    post: {
      findUnique: vi.fn(),
      delete: vi.fn(),
      create: vi.fn(),
    },
    hashtag: {
      upsert: vi.fn(),
    },
    transaction: vi.fn(),
    destroy: vi.fn(),
    sign: vi.fn(() => "signed-upload"),
  };
});

vi.mock("../lib/prisma", () => ({
  prisma: {
    user: mocks.user,
    post: mocks.post,
    hashtag: mocks.hashtag,
    $transaction: mocks.transaction,
  },
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    utils: { api_sign_request: mocks.sign },
    uploader: { destroy: mocks.destroy },
    url: vi.fn(),
  },
}));

import { app } from "../app";
import { parseHashtags } from "../lib/cloudinaryAssets";

function sessionCookie(userId = "viewer-1"): string {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    audience: "reelo-web",
    issuer: "reelo-api",
  });
  return `reelo_session=${token}`;
}

describe("media and post routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects upload signing when unauthenticated", async () => {
    const response = await request(app)
      .post("/uploads/sign")
      .send({ purpose: "post", resourceType: "image" });

    expect(response.status).toBe(401);
  });

  it("returns a signed image upload payload for an authenticated creator", async () => {
    const response = await request(app)
      .post("/uploads/sign")
      .set("Cookie", sessionCookie())
      .send({ purpose: "avatar", resourceType: "image" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      cloudName: "test-cloud",
      apiKey: "test-key",
      signature: "signed-upload",
      folder: "reelo/avatars",
      resourceType: "image",
      params: {
        folder: "reelo/avatars",
        eager: "c_fill,g_face,h_400,w_400",
        allowed_formats: "jpg,jpeg,png,webp,gif",
        upload_preset: "reelo_images",
      },
    });
    expect(mocks.sign).toHaveBeenCalledWith(
      expect.objectContaining({ timestamp: expect.any(Number) }),
      "test-secret",
    );
  });

  it("rejects media URLs outside the configured Cloudinary host", async () => {
    const response = await request(app)
      .post("/posts")
      .set("Cookie", sessionCookie())
      .send({
        mediaUrl: "https://attacker.example/test.jpg",
        publicId: "reelo/posts/test",
        mediaType: "IMAGE",
        width: 800,
        height: 1000,
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain("Cloudinary");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects videos longer than one minute", async () => {
    const response = await request(app)
      .post("/posts")
      .set("Cookie", sessionCookie())
      .send({
        mediaUrl:
          "https://res.cloudinary.com/test-cloud/video/upload/reelo/posts/test.mp4",
        publicId: "reelo/posts/test",
        mediaType: "VIDEO",
        width: 800,
        height: 1000,
        duration: 60.01,
      });

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("returns video dimensions, duration, and thumbnail on post detail", async () => {
    const thumbnailUrl =
      "https://res.cloudinary.com/test-cloud/image/upload/video-preview.jpg";
    mocks.post.findUnique.mockResolvedValue({
      id: "video-1",
      mediaUrl:
        "https://res.cloudinary.com/test-cloud/video/upload/video-1.mp4",
      thumbnailUrl,
      mediaType: "VIDEO",
      caption: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      width: 720,
      height: 1280,
      duration: 24,
      authorId: "creator-1",
      author: { id: "creator-1", username: "creator", avatarUrl: null },
      _count: { likes: 0, comments: 0 },
      hashtags: [],
      likes: [],
    });

    const response = await request(app).get("/posts/video-1");

    expect(response.status).toBe(200);
    expect(response.body.post).toMatchObject({
      width: 720,
      height: 1280,
      duration: 24,
      thumbnailUrl,
    });
  });

  it("normalizes and caps hashtags while creating a post", async () => {
    const hashtagUpsert = vi.fn(
      async ({ where }: { where: { name: string } }) => ({
        id: `tag-${where.name}`,
      }),
    );
    const createdPost = {
      id: "post-1",
      mediaUrl:
        "https://res.cloudinary.com/test-cloud/image/upload/reelo/posts/test.jpg",
      publicId: "reelo/posts/test",
      mediaType: "IMAGE",
      thumbnailUrl:
        "https://res.cloudinary.com/test-cloud/image/upload/w_600,f_auto,q_auto/reelo/posts/test",
      caption:
        "#Reelo #Photo_OfTheDay #reelo #one #two #three #four #five #six #seven #eight #nine #ten",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      authorId: "viewer-1",
      author: { id: "viewer-1", username: "viewer", avatarUrl: null },
      _count: { likes: 0, comments: 0 },
      hashtags: [
        "reelo",
        "photo_oftheday",
        "one",
        "two",
        "three",
        "four",
        "five",
        "six",
        "seven",
        "eight",
      ].map((name) => ({ hashtag: { name } })),
    };
    mocks.transaction.mockImplementation(async (callback) =>
      callback({
        hashtag: { upsert: hashtagUpsert },
        post: { create: vi.fn().mockResolvedValue(createdPost) },
      }),
    );

    const response = await request(app)
      .post("/posts")
      .set("Cookie", sessionCookie())
      .send({
        mediaUrl:
          "https://res.cloudinary.com/test-cloud/image/upload/reelo/posts/test.jpg",
        publicId: "reelo/posts/test",
        mediaType: "IMAGE",
        width: 800,
        height: 1000,
        caption: createdPost.caption,
      });

    expect(response.status).toBe(201);
    expect(hashtagUpsert).toHaveBeenCalledTimes(10);
    expect(hashtagUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { name: "photo_oftheday" } }),
    );
    expect(response.body.post.hashtags).toHaveLength(10);
  });

  it("normalizes hashtags, removes duplicates, and caps them at ten", () => {
    expect(
      parseHashtags(
        "#Reelo #Photo_OfTheDay #reelo #one #two #three #four #five #six #seven #eight #nine #ten",
      ),
    ).toEqual([
      "reelo",
      "photo_oftheday",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
    ]);
  });

  it("forbids deleting another user's post", async () => {
    mocks.post.findUnique.mockResolvedValue({
      id: "post-1",
      authorId: "someone-else",
      publicId: "reelo/posts/post-1",
      mediaType: "IMAGE",
    });

    const response = await request(app)
      .delete("/posts/post-1")
      .set("Cookie", sessionCookie());

    expect(response.status).toBe(403);
    expect(mocks.destroy).not.toHaveBeenCalled();
    expect(mocks.post.delete).not.toHaveBeenCalled();
  });
});
