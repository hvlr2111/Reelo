import { randomBytes, scryptSync } from "node:crypto";
import { MediaType, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function getSeedPassword(): string {
  const password = process.env.SEED_PASSWORD;

  if (!password) {
    throw new Error(
      "Set SEED_PASSWORD in apps/api/.env before running the seed.",
    );
  }

  return password;
}

const seedPassword = getSeedPassword();

function hashSeedPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

async function seed(): Promise<void> {
  const users = Array.from({ length: 10 }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");

    return {
      id: `seed-user-${number}`,
      username: `reelo_seed_${number}`,
      email: `reelo_seed_${number}@example.test`,
      passwordHash: hashSeedPassword(seedPassword),
    };
  });

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {
        email: user.email,
        passwordHash: user.passwordHash,
      },
      create: user,
    });
  }

  const posts = Array.from({ length: 100 }, (_, index) => {
    const number = String(index + 1).padStart(3, "0");
    const mediaType = index % 5 === 0 ? MediaType.VIDEO : MediaType.IMAGE;

    return {
      id: `seed-post-${number}`,
      authorId: users[index % users.length].id,
      mediaType,
      publicId: null,
      mediaUrl:
        mediaType === MediaType.VIDEO
          ? "https://example.com/placeholder-video.mp4"
          : `https://placehold.co/1080x1920?text=Reelo+Post+${number}`,
      thumbnailUrl:
        mediaType === MediaType.VIDEO
          ? `https://placehold.co/720x1280?text=Reelo+Video+${number}`
          : null,
      caption: `Seeded Reelo post ${Number(number)}`,
    };
  });

  await prisma.post.createMany({
    data: posts,
    skipDuplicates: true,
  });

  console.log(`Seeded ${users.length} users and ${posts.length} posts.`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
