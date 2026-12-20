import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { app } from "../app";

const mockUserModel = vi.hoisted(() => {
  process.env.DATABASE_URL =
    "postgresql://test:test@localhost:5432/reelo_test?schema=public";
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  process.env.WEB_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";

  return {
    create: vi.fn(),
    findUnique: vi.fn(),
  };
});

vi.mock("../lib/prisma", () => ({
  prisma: {
    user: mockUserModel,
  },
}));

const storedUser = {
  id: "user-123",
  username: "reelo_user",
  email: "hello@example.com",
  passwordHash: "$2b$12$stored-hash",
  avatarUrl: null,
  bio: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

function expectNoPrivateFields(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(expectNoPrivateFields);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nestedValue] of Object.entries(value)) {
    expect(key).not.toMatch(/^(email|passwordHash)$/i);
    expectNoPrivateFields(nestedValue);
  }
}

describe("auth routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers users with bcrypt hashes and sets an httpOnly cookie", async () => {
    mockUserModel.create.mockResolvedValue(storedUser);

    const response = await request(app).post("/auth/register").send({
      username: "Reelo_User",
      email: "HELLO@example.com",
      password: "Asecurepassword1",
    });

    expect(response.status).toBe(201);
    expect(response.body.user.username).toBe("reelo_user");
    expectNoPrivateFields(response.body);
    expect(mockUserModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          username: "reelo_user",
          email: "hello@example.com",
          passwordHash: expect.stringMatching(/^\$2[aby]\$/),
        }),
      }),
    );
    expect(response.headers["set-cookie"]?.[0]).toContain("HttpOnly");
    expect(response.headers["set-cookie"]?.[0]).toContain("SameSite=Lax");
  });

  it("logs in with a valid password and rejects an invalid password", async () => {
    const passwordHash = await bcrypt.hash("Asecurepassword1", 4);
    mockUserModel.findUnique.mockResolvedValue({
      ...storedUser,
      passwordHash,
    });

    const success = await request(app).post("/auth/login").send({
      email: "HELLO@example.com",
      password: "Asecurepassword1",
    });

    expect(success.status).toBe(200);
    expectNoPrivateFields(success.body);
    expect(success.headers["set-cookie"]?.[0]).toContain("HttpOnly");

    const failure = await request(app).post("/auth/login").send({
      email: "hello@example.com",
      password: "incorrect-password",
    });

    expect(failure.status).toBe(401);
    expect(failure.body.error).toBe("Invalid email or password.");
  });

  it("requires a valid session to read the current user", async () => {
    const unauthenticated = await request(app).get("/auth/me");
    expect(unauthenticated.status).toBe(401);

    mockUserModel.create.mockResolvedValue(storedUser);
    const registration = await request(app).post("/auth/register").send({
      username: "Reelo_User",
      email: "hello@example.com",
      password: "Asecurepassword1",
    });
    const setCookie = registration.headers["set-cookie"]?.[0];
    if (!setCookie) {
      throw new Error("Registration response did not set a session cookie.");
    }

    mockUserModel.findUnique.mockResolvedValue(storedUser);
    const response = await request(app)
      .get("/auth/me")
      .set("Cookie", setCookie.split(";")[0]);

    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(storedUser.id);
    expectNoPrivateFields(response.body);
  });
});
