import bcrypt from "bcryptjs";
import { config } from "dotenv";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { assertTestDatabaseUrl } from "../apps/api/src/test/databaseSafety";

export default async function globalSetup(): Promise<void> {
  config({
    path: resolve(process.cwd(), "apps/api/.env.test"),
    override: false,
  });
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL_UNPOOLED ??= process.env.DATABASE_URL;
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  assertTestDatabaseUrl(process.env.DATABASE_URL_UNPOOLED);

  const prismaCli = resolve(
    process.cwd(),
    "node_modules/prisma/build/index.js",
  );
  const apiDirectory = resolve(process.cwd(), "apps/api");
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    cwd: apiDirectory,
    env: process.env,
    stdio: "inherit",
  });

  const prisma = new PrismaClient();
  try {
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = current_schema()
        AND tablename <> '_prisma_migrations'
    `;
    if (tables.length > 0) {
      const quotedTables = tables
        .map(({ tablename }) => `"${tablename.replace(/"/g, '""')}"`)
        .join(", ");
      await prisma.$executeRawUnsafe(
        `TRUNCATE TABLE ${quotedTables} RESTART IDENTITY CASCADE`,
      );
    }

    const passwordHash = await bcrypt.hash("Password123!", 12);
    await prisma.user.createMany({
      data: [
        {
          id: "e2e_alice",
          username: "e2e_alice",
          email: "alice@e2e.reelo.test",
          passwordHash,
          bio: "E2E showcase account",
        },
        {
          id: "e2e_bob",
          username: "e2e_bob",
          email: "bob@e2e.reelo.test",
          passwordHash,
          bio: "E2E creator",
        },
        {
          id: "e2e_cara",
          username: "e2e_cara",
          email: "cara@e2e.reelo.test",
          passwordHash,
          bio: "E2E creator",
        },
      ],
    });
    await prisma.post.createMany({
      data: [
        {
          id: "e2e_post_alice",
          authorId: "e2e_alice",
          mediaUrl:
            "https://res.cloudinary.com/test-cloud/image/upload/v1/reelo/posts/alice.png",
          publicId: "reelo/posts/alice",
          mediaType: "IMAGE",
          thumbnailUrl:
            "https://res.cloudinary.com/test-cloud/image/upload/w_600,f_auto,q_auto/reelo/posts/alice",
          width: 32,
          height: 32,
          caption: "A test moment #e2e",
        },
        {
          id: "e2e_post_bob",
          authorId: "e2e_bob",
          mediaUrl:
            "https://res.cloudinary.com/test-cloud/image/upload/v1/reelo/posts/bob.png",
          publicId: "reelo/posts/bob",
          mediaType: "IMAGE",
          thumbnailUrl:
            "https://res.cloudinary.com/test-cloud/image/upload/w_600,f_auto,q_auto/reelo/posts/bob",
          width: 32,
          height: 32,
          caption: "A test post from Bob",
        },
        {
          id: "e2e_post_cara",
          authorId: "e2e_cara",
          mediaUrl:
            "https://res.cloudinary.com/test-cloud/image/upload/v1/reelo/posts/cara.png",
          publicId: "reelo/posts/cara",
          mediaType: "IMAGE",
          thumbnailUrl:
            "https://res.cloudinary.com/test-cloud/image/upload/w_600,f_auto,q_auto/reelo/posts/cara",
          width: 32,
          height: 32,
          caption: "A test post from Cara #testing",
        },
      ],
    });
  } finally {
    await prisma.$disconnect();
  }
}
