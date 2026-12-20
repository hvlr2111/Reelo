import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { PrismaClient } from "@prisma/client";
import type { SuperAgentTest } from "supertest";
import type { Prisma } from "@prisma/client";

let factoryId = 0;

function nextId(prefix: string): string {
  factoryId += 1;
  return `${prefix}_${factoryId}`;
}

export async function createUser(
  client: PrismaClient,
  overrides: Partial<Prisma.UserCreateInput> = {},
) {
  const username = overrides.username ?? nextId("test_user");
  return client.user.create({
    data: {
      username,
      email: overrides.email ?? `${username}@test.reelo.test`,
      passwordHash:
        overrides.passwordHash ?? (await bcrypt.hash("Password123!", 12)),
      ...overrides,
    },
  });
}

export async function createPost(
  client: PrismaClient,
  authorId: string,
  overrides: Partial<Prisma.PostCreateInput> = {},
) {
  return client.post.create({
    data: {
      author: { connect: { id: authorId } },
      mediaUrl:
        "https://res.cloudinary.com/test-cloud/image/upload/test/post.jpg",
      mediaType: "IMAGE",
      thumbnailUrl:
        "https://res.cloudinary.com/test-cloud/image/upload/test/thumb.jpg",
      width: 1080,
      height: 1350,
      ...overrides,
    },
  });
}

export async function createFollow(
  client: PrismaClient,
  followerId: string,
  followingId: string,
) {
  return client.follow.create({ data: { followerId, followingId } });
}

export function loginAs(agent: SuperAgentTest, userId: string): SuperAgentTest {
  const token = jwt.sign(
    { sub: userId },
    process.env.JWT_SECRET ?? "test-only-secret-at-least-32-characters",
    { algorithm: "HS256", audience: "reelo-web", issuer: "reelo-api" },
  );
  return agent.set("Cookie", `reelo_session=${token}`);
}
