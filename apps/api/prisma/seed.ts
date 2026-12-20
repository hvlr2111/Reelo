import "dotenv/config";
import bcrypt from "bcryptjs";
import { faker } from "@faker-js/faker";
import { MediaType, PrismaClient } from "@prisma/client";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { z } from "zod";
import { cloudinary } from "../src/config/cloudinary";
import { buildThumbnailUrl, parseHashtags } from "../src/lib/cloudinaryAssets";
import { createNotification } from "../src/services/notifications";
import {
  buildCaption,
  buildFollowPairs,
  generateUniqueUsername,
  randomInteger,
  selectUniqueLikers,
  skewedRandomPick,
} from "./seedHelpers";

const prisma = new PrismaClient();
const prismaDirectory = path.resolve(process.cwd(), "prisma");
const assetsDirectory = path.join(prismaDirectory, "seed-assets");
const uploadCachePath = path.join(assetsDirectory, ".upload-cache.json");
const seedDomain = "@seed.reelo.test";
const demoUserId = "reelo_demo_seed_user";
const userCount = 25;
const postCount = 70;
const bcryptRounds = 12;

type SeedAssetType = "IMAGE" | "VIDEO";
type SeedAsset = {
  type: SeedAssetType;
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  duration: number | null;
  bytes: number;
  format: string;
};

type UploadSource = {
  cacheKey: string;
  filePath: string;
  type: SeedAssetType;
};

const cachedAssetSchema = z.object({
  type: z.enum(["IMAGE", "VIDEO"]),
  publicId: z.string().min(1),
  secureUrl: z.string().url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  duration: z.number().positive().nullable(),
  bytes: z.number().int().nonnegative(),
  format: z.string().min(1),
});
const assetCacheSchema = z.record(z.string(), cachedAssetSchema);

type SeedUser = {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  avatarUrl: string;
  avatarPublicId: null;
  bio: string | null;
  createdAt: Date;
};

type SeedPost = {
  id: string;
  authorId: string;
  mediaUrl: string;
  publicId: string;
  mediaType: MediaType;
  thumbnailUrl: string;
  width: number;
  height: number;
  duration: number | null;
  caption: string | null;
  createdAt: Date;
};

const userBios = [
  "Collecting little moments and good light.",
  "Weekend hikes, weekday coffee.",
  "Making things, learning as I go.",
  "Usually outside or looking for the best noodles.",
  "A camera roll full of places and people I love.",
  "Here for art, animals, and long walks.",
  "Building a softer kind of internet.",
  "Finding beauty in the everyday.",
];

const captionPools = [
  [
    "A slow morning and nowhere else to be.",
    "Taking the scenic route, always.",
    "A little reminder to look up.",
  ],
  [
    "Made with whatever was in the fridge.",
    "The kind of lunch worth lingering over.",
    "Saving room for one more bite.",
  ],
  [
    "One more rep, one more reason to show up.",
    "Moving at my own pace today.",
    "Small progress still counts.",
  ],
  [
    "A messy desk and a very good idea.",
    "Made this just to see what would happen.",
    "A few colors can change the whole mood.",
  ],
  [
    "Meet the actual star of the house.",
    "We took the long way around the park.",
    "Tiny paws, enormous personality.",
  ],
  [
    "A quiet corner I almost walked past.",
    "The air smelled like rain and pine.",
    "Leaving the trail a little better than we found it.",
  ],
  [
    "Still thinking about that last song.",
    "A room full of strangers singing together.",
    "This one sounded even better live.",
  ],
  [
    "Finally got the little details working.",
    "A fresh build and a fresh cup of coffee.",
    "The best ideas show up after a walk.",
  ],
];

const hashtagNames = [
  "weekend",
  "travel",
  "food",
  "coffee",
  "nature",
  "citywalk",
  "art",
  "homemade",
  "fitness",
  "sunset",
  "pets",
  "music",
  "design",
  "slowdays",
  "reelo",
  "goodlight",
  "hiking",
  "studio",
  "streetphoto",
  "garden",
  "breakfast",
  "creative",
  "everyday",
  "ocean",
  "books",
  "runclub",
  "architecture",
  "localfinds",
  "summer",
  "littlethings",
];
const weightedHashtags = [
  ...hashtagNames.slice(0, 8).flatMap((name) => [name, name, name]),
  ...hashtagNames.slice(8),
];

const commentPool = [
  "This is such a good moment.",
  "Love the colors here.",
  "Adding this place to my list.",
  "That light is unreal.",
  "You always find the best spots.",
  "Okay, this made my day.",
  "The little details ✨",
  "Looks like the perfect afternoon.",
  "I can almost smell this.",
  "That view though!",
  "So peaceful.",
  "Need to try this soon.",
  "The best kind of weekend.",
  "This feels like a deep breath.",
  "Such a lovely frame.",
  "You captured the feeling perfectly.",
  "Now I want coffee.",
  "A tiny bit of magic.",
  "The colors are everything.",
  "This made me smile.",
  "What a lovely find.",
  "More of this, please.",
  "I love the texture here.",
  "That looks delicious.",
  "The sweetest little face.",
  "A perfect golden hour.",
  "This is your sign to go.",
  "What a beautiful day.",
  "So glad you shared this.",
  "That must have sounded incredible.",
  "A very good use of a day off.",
  "The view is worth the climb.",
  "This deserves a print.",
  "I would happily stay here all day.",
  "Love seeing your world.",
  "This is such a mood.",
  "The best kind of chaos.",
  "I can hear the ocean from here.",
  "A little moment, perfectly kept.",
  "That looks like home.",
  "More please 🙌",
  "This one feels special.",
  "Great recommendation.",
  "You had me at the first bite.",
  "The happiest little adventure.",
  "A lovely reminder.",
  "This made me want to get outside.",
  "Beautifully done.",
  "I need this playlist.",
  "That color palette!",
  "So much joy in one frame.",
  "I would go back in a heartbeat.",
  "Made me stop scrolling.",
  "That is a very good dog.",
  "What a view to wake up to.",
  "A new favorite of mine.",
  "The effort paid off.",
  "You can feel the sunshine.",
  "This is why we go exploring.",
  "Absolute perfection.",
];

const random = () => faker.number.int({ min: 0, max: 999_999 }) / 1_000_000;

function logProgress(label: string, completed: number, total: number) {
  console.log(`${label} ${completed}/${total}`);
}

function safeErrorMessage(error: unknown): string {
  let message = error instanceof Error ? error.message : String(error);
  const secrets = [
    process.env.DATABASE_URL,
    process.env.DATABASE_URL_UNPOOLED,
    process.env.JWT_SECRET,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
    process.env.SEED_PASSWORD,
  ].filter((value): value is string => Boolean(value));
  for (const secret of secrets)
    message = message.replaceAll(secret, "[redacted]");
  return message
    .replace(/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, "[database connection URL]")
    .replace(/(password|api_secret|api_key)=([^&\s]+)/gi, "$1=[redacted]")
    .slice(0, 600);
}

function assertSafeEnvironment() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  let hostname: string;
  try {
    hostname = new URL(databaseUrl).hostname;
  } catch {
    throw new Error("DATABASE_URL is invalid.");
  }
  console.log(`Using database host: ${hostname}`);
  if (
    process.env.NODE_ENV === "production" &&
    !process.argv.includes("--force")
  ) {
    throw new Error(
      "Refusing to seed in production. Pass --force only if this is intentional.",
    );
  }
}

function daysAgo(days: number, now: Date): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

async function listFiles(folder: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return [];
    }
    throw error;
  }
  const files = await Promise.all(
    entries.map((entry) => {
      const entryPath = path.join(folder, entry.name);
      return entry.isDirectory() ? listFiles(entryPath) : [entryPath];
    }),
  );
  return files.flat().sort();
}

async function downloadFile(url: string, filePath: string): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok)
        throw new Error(`Image download returned ${response.status}.`);
      await writeFile(filePath, Buffer.from(await response.arrayBuffer()));
      return;
    } catch (error) {
      lastError = error;
      if (attempt < 2)
        await new Promise((resolve) =>
          setTimeout(resolve, 250 * (attempt + 1)),
        );
    }
  }
  throw lastError instanceof Error
    ? new Error(`Unable to download fallback image: ${lastError.message}`)
    : new Error("Unable to download a fallback image.");
}

async function resolveImageSources(
  temporaryDirectory: string,
): Promise<UploadSource[]> {
  const imageDirectory = path.join(assetsDirectory, "images");
  const files = await listFiles(imageDirectory);
  const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
  const imageFiles = files.filter((file) =>
    allowedExtensions.has(path.extname(file).toLowerCase()),
  );
  for (const unsupported of files.filter(
    (file) => !allowedExtensions.has(path.extname(file).toLowerCase()),
  )) {
    console.warn(
      `Skipping unsupported image asset: ${path.basename(unsupported)}`,
    );
  }
  if (imageFiles.length > 0) {
    return imageFiles.map((file) => ({
      cacheKey: `file:${path.relative(prismaDirectory, file).replace(/\\/g, "/")}`,
      filePath: file,
      type: "IMAGE",
    }));
  }

  console.log("No image files found; downloading 36 Picsum photos.");
  const dimensions = Array.from({ length: 36 }, (_, index) => {
    if (index < 26) return { width: 1080, height: 1350 };
    if (index < 31) return { width: 1080, height: 1080 };
    return { width: 1350, height: 900 };
  });
  return mapConcurrent(dimensions, 3, async (size, index) => {
    const url = `https://picsum.photos/seed/${index + 1}/${size.width}/${size.height}`;
    const filePath = path.join(
      temporaryDirectory,
      `fallback-image-${String(index + 1).padStart(2, "0")}.jpg`,
    );
    await downloadFile(url, filePath);
    return { cacheKey: url, filePath, type: "IMAGE" as const };
  });
}

async function resolveVideoSources(): Promise<UploadSource[]> {
  const videoDirectory = path.join(assetsDirectory, "videos");
  const files = await listFiles(videoDirectory);
  const allowedExtensions = new Set([".mp4", ".webm", ".mov"]);
  const videoFiles = files.filter((file) =>
    allowedExtensions.has(path.extname(file).toLowerCase()),
  );
  for (const unsupported of files.filter(
    (file) => !allowedExtensions.has(path.extname(file).toLowerCase()),
  )) {
    console.warn(
      `Skipping unsupported video asset: ${path.basename(unsupported)}`,
    );
  }
  if (videoFiles.length === 0) {
    console.warn(
      "No .mp4, .webm, or .mov files found in prisma/seed-assets/videos; seeded posts will be images only.",
    );
  }
  return videoFiles.slice(0, 8).map((file) => ({
    cacheKey: `file:${path.relative(prismaDirectory, file).replace(/\\/g, "/")}`,
    filePath: file,
    type: "VIDEO",
  }));
}

async function mapConcurrent<T, R>(
  values: readonly T[],
  concurrency: number,
  mapper: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let nextIndex = 0;
  let firstError: unknown;
  const workers = Array.from(
    { length: Math.min(concurrency, values.length) },
    async () => {
      while (nextIndex < values.length && firstError === undefined) {
        const index = nextIndex;
        nextIndex += 1;
        try {
          results[index] = await mapper(values[index]!, index);
        } catch (error) {
          firstError = error;
        }
      }
    },
  );
  await Promise.all(workers);
  if (firstError !== undefined) throw firstError;
  return results;
}

function readAssetCache(): Promise<Record<string, SeedAsset>> {
  return readFile(uploadCachePath, "utf8")
    .then((contents) => {
      const parsed: unknown = JSON.parse(contents);
      const validated = assetCacheSchema.safeParse(parsed);
      if (!validated.success)
        throw new Error("Upload cache has an invalid shape.");
      return validated.data;
    })
    .catch((error: unknown) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return {};
      }
      throw error;
    });
}

async function saveAssetCache(cache: Record<string, SeedAsset>): Promise<void> {
  await mkdir(assetsDirectory, { recursive: true });
  await writeFile(
    uploadCachePath,
    `${JSON.stringify(cache, null, 2)}\n`,
    "utf8",
  );
}

function mediaLimit(type: SeedAssetType): number {
  return type === "VIDEO" ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
}

async function removeCloudinaryAsset(asset: SeedAsset): Promise<void> {
  try {
    await cloudinary.uploader.destroy(asset.publicId, {
      resource_type: asset.type === "VIDEO" ? "video" : "image",
      invalidate: true,
    });
  } catch {
    console.warn(`Could not remove rejected seed asset ${asset.publicId}.`);
  }
}

async function uploadSource(
  source: UploadSource,
  cache: Record<string, SeedAsset>,
  saveCache: () => Promise<void>,
): Promise<SeedAsset | null> {
  const fileStats = await stat(source.filePath);
  if (fileStats.size > mediaLimit(source.type)) {
    console.warn(
      `Skipping ${path.basename(source.filePath)}: it exceeds the app's ${source.type === "VIDEO" ? "50 MB" : "10 MB"} upload limit.`,
    );
    return null;
  }

  const cached = cache[source.cacheKey];
  if (cached) {
    if (cached.type !== source.type) {
      throw new Error(
        `Upload cache type does not match ${path.basename(source.filePath)}.`,
      );
    }
    if (
      cached.type === "VIDEO" &&
      (cached.duration === null || cached.duration > 60)
    ) {
      console.warn(
        `Skipping cached video ${path.basename(source.filePath)} because its duration exceeds 60 seconds or is unavailable.`,
      );
      await removeCloudinaryAsset(cached);
      delete cache[source.cacheKey];
      await saveCache();
      return null;
    }
    if (cached.bytes <= mediaLimit(source.type)) return cached;
    console.warn(
      `Skipping cached ${source.type.toLowerCase()} ${path.basename(source.filePath)} because it exceeds the app upload size limit.`,
    );
    await removeCloudinaryAsset(cached);
    delete cache[source.cacheKey];
    await saveCache();
    return null;
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await cloudinary.uploader.upload(source.filePath, {
        folder: "reelo/seed",
        tags: ["seed"],
        resource_type: source.type === "VIDEO" ? "video" : "image",
        use_filename: true,
        unique_filename: true,
        overwrite: false,
      });
      const asset: SeedAsset = {
        type: source.type,
        publicId: result.public_id,
        secureUrl: result.secure_url,
        width: result.width,
        height: result.height,
        duration: source.type === "VIDEO" ? (result.duration ?? null) : null,
        bytes: result.bytes,
        format: result.format,
      };

      if (
        !asset.publicId ||
        !asset.secureUrl ||
        !Number.isInteger(asset.width) ||
        !Number.isInteger(asset.height) ||
        !Number.isFinite(asset.bytes)
      ) {
        throw new Error("Cloudinary returned incomplete media metadata.");
      }
      if (source.type === "VIDEO" && asset.duration === null) {
        console.warn(
          `Skipping ${path.basename(source.filePath)} because Cloudinary did not return its duration.`,
        );
        await removeCloudinaryAsset(asset);
        return null;
      }
      if (source.type === "VIDEO" && asset.duration! > 60) {
        console.warn(
          `Skipping ${path.basename(source.filePath)}: its ${asset.duration!.toFixed(1)} second duration exceeds the 60 second app limit.`,
        );
        await removeCloudinaryAsset(asset);
        return null;
      }
      if (asset.bytes > mediaLimit(source.type)) {
        console.warn(
          `Skipping ${path.basename(source.filePath)}: Cloudinary reports it exceeds the app upload size limit.`,
        );
        await removeCloudinaryAsset(asset);
        return null;
      }

      cache[source.cacheKey] = asset;
      await saveCache();
      return asset;
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        console.warn(
          `Cloudinary upload attempt ${attempt + 1}/3 failed for ${path.basename(source.filePath)}; retrying.`,
        );
        await new Promise((resolve) =>
          setTimeout(resolve, 300 * (attempt + 1)),
        );
      }
    }
  }
  throw lastError instanceof Error
    ? new Error(
        `Cloudinary upload failed after 3 attempts for ${path.basename(source.filePath)}: ${safeErrorMessage(lastError)}`,
      )
    : new Error(
        `Cloudinary upload failed after 3 attempts for ${path.basename(source.filePath)}.`,
      );
}

async function uploadMedia(sources: UploadSource[]): Promise<SeedAsset[]> {
  const cache = await readAssetCache();
  let writeQueue = Promise.resolve();
  const saveCache = () => {
    writeQueue = writeQueue.then(() => saveAssetCache(cache));
    return writeQueue;
  };
  let completed = 0;
  const results = await mapConcurrent(sources, 3, async (source) => {
    const asset = await uploadSource(source, cache, saveCache);
    completed += 1;
    logProgress("Uploading media...", completed, sources.length);
    return asset;
  });
  return results.filter((asset): asset is SeedAsset => asset !== null);
}

function createUsers(now: Date, passwordHash: string): SeedUser[] {
  const usedUsernames = new Set<string>(["demo"]);
  const demo: SeedUser = {
    id: demoUserId,
    username: "demo",
    email: `demo${seedDomain}`,
    passwordHash,
    avatarUrl: "https://api.dicebear.com/9.x/thumbs/png?seed=demo",
    avatarPublicId: null,
    bio: "A few favorite moments from the people and places I love.",
    createdAt: daysAgo(180, now),
  };
  const users: SeedUser[] = [demo];

  for (let index = 1; index < userCount; index += 1) {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const suffix = faker.number.int({ min: 1, max: 99 });
    const username = generateUniqueUsername(
      `${firstName}_${lastName}${suffix}`,
      usedUsernames,
    );
    const bio = random() < 0.25 ? null : faker.helpers.arrayElement(userBios);
    users.push({
      id: `reelo_demo_seed_user_${String(index).padStart(2, "0")}`,
      username,
      email: `${username}${seedDomain}`,
      passwordHash,
      avatarUrl: `https://api.dicebear.com/9.x/thumbs/png?seed=${encodeURIComponent(username)}`,
      avatarPublicId: null,
      bio,
      createdAt: daysAgo(random() * 365, now),
    });
  }
  return users;
}

function postAuthorIds(users: SeedUser[]): string[] {
  const counts = [
    10,
    ...Array.from({ length: 5 }, () => 7),
    ...Array.from({ length: 5 }, () => 3),
    ...Array.from({ length: 10 }, () => 1),
    ...Array.from({ length: 4 }, () => 0),
  ];
  return faker.helpers.shuffle(
    counts.flatMap((count, index) =>
      Array.from({ length: count }, () => users[index]!.id),
    ),
  );
}

function randomDateAfter(start: Date, now: Date): Date {
  const availableMilliseconds = Math.max(1, now.getTime() - start.getTime());
  return new Date(
    start.getTime() + randomInteger(1, availableMilliseconds, random),
  );
}

function createPosts(
  users: SeedUser[],
  imageAssets: SeedAsset[],
  videoAssets: SeedAsset[],
  now: Date,
): SeedPost[] {
  if (imageAssets.length === 0) {
    throw new Error("No usable Cloudinary image assets are available.");
  }
  const authors = postAuthorIds(users);
  if (authors.length !== postCount) {
    throw new Error("Seed post author distribution must total 70 posts.");
  }
  let imageIndex = 0;
  let videoIndex = 0;
  return authors.map((authorId, index) => {
    const wantsVideo = videoAssets.length > 0 && index % 5 === 4;
    const asset = wantsVideo
      ? videoAssets[videoIndex++ % videoAssets.length]!
      : imageAssets[imageIndex++ % imageAssets.length]!;
    const mediaType =
      asset.type === "VIDEO" ? MediaType.VIDEO : MediaType.IMAGE;
    const caption = buildCaption(captionPools, weightedHashtags, random);
    const ageDays = random() ** 2 * 30;
    const createdAt = daysAgo(ageDays, now);
    return {
      id: `reelo_demo_seed_post_${String(index + 1).padStart(3, "0")}`,
      authorId,
      mediaUrl: asset.secureUrl,
      publicId: asset.publicId,
      mediaType,
      thumbnailUrl: buildThumbnailUrl(asset.publicId, mediaType),
      width: asset.width,
      height: asset.height,
      duration: mediaType === MediaType.VIDEO ? asset.duration : null,
      caption,
      createdAt,
    };
  });
}

function createSocialGraph(users: SeedUser[], posts: SeedPost[], now: Date) {
  const userIds = users.map((user) => user.id);
  const follows = buildFollowPairs(userIds, random, demoUserId);
  const likes: Array<{ userId: string; postId: string; createdAt: Date }> = [];
  const comments: Array<{
    id: string;
    userId: string;
    postId: string;
    text: string;
    createdAt: Date;
  }> = [];
  let commentNumber = 0;

  for (const post of posts) {
    const roll = random();
    const likeCount =
      roll < 0.06
        ? randomInteger(15, 24, random)
        : roll < 0.28
          ? randomInteger(8, 14, random)
          : randomInteger(0, 7, random);
    for (const userId of selectUniqueLikers(
      userIds,
      post.authorId,
      likeCount,
      random,
    )) {
      likes.push({
        userId,
        postId: post.id,
        createdAt: randomDateAfter(post.createdAt, now),
      });
    }

    const commentCount = randomInteger(0, 8, random);
    const possibleAuthors = users.filter((user) => user.id !== post.authorId);
    for (let index = 0; index < commentCount; index += 1) {
      const author = skewedRandomPick(possibleAuthors, random, 1.15);
      const text = faker.helpers.arrayElement(commentPool);
      commentNumber += 1;
      comments.push({
        id: `reelo_demo_seed_comment_${String(commentNumber).padStart(4, "0")}`,
        userId: author.id,
        postId: post.id,
        text,
        createdAt: randomDateAfter(post.createdAt, now),
      });
    }
  }

  const demoPosts = posts.filter((post) => post.authorId === demoUserId);
  const demoPost = demoPosts[0]!;
  const demoPostLikes = new Set(
    likes
      .filter((like) => like.postId === demoPost.id)
      .map((like) => like.userId),
  );
  for (const userId of selectUniqueLikers(userIds, demoUserId, 8, random)) {
    if (demoPostLikes.has(userId)) continue;
    likes.push({
      userId,
      postId: demoPost.id,
      createdAt: randomDateAfter(demoPost.createdAt, now),
    });
    demoPostLikes.add(userId);
  }

  let demoCommentCount = comments.filter((comment) =>
    demoPosts.some((post) => post.id === comment.postId),
  ).length;
  const possibleDemoCommenters = users.filter((user) => user.id !== demoUserId);
  while (demoCommentCount < 5) {
    const availablePosts = demoPosts.filter(
      (post) =>
        comments.filter((comment) => comment.postId === post.id).length < 8,
    );
    if (availablePosts.length === 0) break;
    const post = skewedRandomPick(availablePosts, random, 1.2);
    const author = skewedRandomPick(possibleDemoCommenters, random, 1.2);
    commentNumber += 1;
    comments.push({
      id: `reelo_demo_seed_comment_${String(commentNumber).padStart(4, "0")}`,
      userId: author.id,
      postId: post.id,
      text: faker.helpers.arrayElement(commentPool),
      createdAt: randomDateAfter(post.createdAt, now),
    });
    demoCommentCount += 1;
  }

  return { follows, likes, comments };
}

type DemoNotificationAction =
  | {
      type: "LIKE";
      actorId: string;
      postId: string;
      createdAt: Date;
    }
  | {
      type: "COMMENT";
      actorId: string;
      postId: string;
      commentId: string;
      createdAt: Date;
    }
  | { type: "NEW_FOLLOWER"; actorId: string; createdAt: Date };

function buildDemoNotificationActions(
  users: SeedUser[],
  posts: SeedPost[],
  follows: Array<{ followerId: string; followingId: string }>,
  likes: Array<{ userId: string; postId: string; createdAt: Date }>,
  comments: Array<{
    id: string;
    userId: string;
    postId: string;
    createdAt: Date;
  }>,
  now: Date,
): DemoNotificationAction[] {
  const demoPostIds = new Set(
    posts.filter((post) => post.authorId === demoUserId).map((post) => post.id),
  );
  const likeActions = faker.helpers
    .shuffle(
      likes.filter(
        (like) => demoPostIds.has(like.postId) && like.userId !== demoUserId,
      ),
    )
    .slice(0, 7)
    .map((like): DemoNotificationAction => ({
      type: "LIKE",
      actorId: like.userId,
      postId: like.postId,
      createdAt: like.createdAt,
    }));
  const commentActions = faker.helpers
    .shuffle(
      comments.filter(
        (comment) =>
          demoPostIds.has(comment.postId) && comment.userId !== demoUserId,
      ),
    )
    .slice(0, 5)
    .map((comment): DemoNotificationAction => ({
      type: "COMMENT",
      actorId: comment.userId,
      postId: comment.postId,
      commentId: comment.id,
      createdAt: comment.createdAt,
    }));
  const followerActions = faker.helpers
    .shuffle(
      follows
        .filter((follow) => follow.followingId === demoUserId)
        .map((follow) => follow.followerId),
    )
    .slice(0, 3)
    .map((actorId): DemoNotificationAction => ({
      type: "NEW_FOLLOWER",
      actorId,
      createdAt: daysAgo(random() * 7, now),
    }));
  if (likeActions.length !== 7 || commentActions.length !== 5) {
    throw new Error(
      "Unable to generate enough demo post activity for notifications.",
    );
  }
  return [...likeActions, ...commentActions, ...followerActions];
}

async function createSeedPosts(posts: SeedPost[]): Promise<void> {
  const hashtagNames = [
    ...new Set(
      posts.flatMap((post) => parseHashtags(post.caption ?? undefined)),
    ),
  ];
  await prisma.$transaction(
    async (transaction) => {
      if (hashtagNames.length > 0) {
        await transaction.hashtag.createMany({
          data: hashtagNames.map((name) => ({ name })),
          skipDuplicates: true,
        });
      }
      const hashtags = await transaction.hashtag.findMany({
        where: { name: { in: hashtagNames } },
        select: { id: true, name: true },
      });
      const hashtagIds = new Map(hashtags.map(({ name, id }) => [name, id]));

      await transaction.post.createMany({ data: posts });
      const postHashtags = posts.flatMap((post) =>
        parseHashtags(post.caption ?? undefined).map((name) => {
          const hashtagId = hashtagIds.get(name);
          if (!hashtagId) {
            throw new Error(
              `Hashtag ${name} was not available after insertion.`,
            );
          }
          return { postId: post.id, hashtagId };
        }),
      );
      if (postHashtags.length > 0) {
        await transaction.postHashtag.createMany({
          data: postHashtags,
          skipDuplicates: true,
        });
      }
    },
    { timeout: 30_000 },
  );
}

async function createSocialData(
  users: SeedUser[],
  posts: SeedPost[],
  social: ReturnType<typeof createSocialGraph>,
  now: Date,
): Promise<void> {
  const actions = buildDemoNotificationActions(
    users,
    posts,
    social.follows,
    social.likes,
    social.comments,
    now,
  );
  await prisma.$transaction(
    async (transaction) => {
      if (social.follows.length > 0) {
        await transaction.follow.createMany({
          data: social.follows,
          skipDuplicates: true,
        });
      }
      if (social.likes.length > 0) {
        await transaction.like.createMany({
          data: social.likes,
          skipDuplicates: true,
        });
      }
      if (social.comments.length > 0) {
        await transaction.comment.createMany({
          data: social.comments,
          skipDuplicates: true,
        });
      }

      for (const [index, action] of actions.entries()) {
        const dispatch =
          action.type === "LIKE"
            ? await createNotification(transaction, {
                type: "LIKE",
                actorId: action.actorId,
                userId: demoUserId,
                postId: action.postId,
              })
            : action.type === "COMMENT"
              ? await createNotification(transaction, {
                  type: "COMMENT",
                  actorId: action.actorId,
                  userId: demoUserId,
                  postId: action.postId,
                  commentId: action.commentId,
                })
              : await createNotification(transaction, {
                  type: "NEW_FOLLOWER",
                  actorId: action.actorId,
                  userId: demoUserId,
                });
        if (dispatch) {
          await transaction.notification.update({
            where: { id: dispatch.id },
            data: { read: index % 3 === 0, createdAt: action.createdAt },
          });
        }
      }
    },
    { timeout: 30_000 },
  );
}

async function deleteSeededDatabaseRows(): Promise<void> {
  const seededUsers = await prisma.user.findMany({
    where: { email: { endsWith: seedDomain } },
    select: { id: true },
  });
  if (seededUsers.length === 0) {
    console.log("No previously seeded users found.");
    return;
  }
  const userIds = seededUsers.map((user) => user.id);
  const seededPosts = await prisma.post.findMany({
    where: { authorId: { in: userIds } },
    select: {
      id: true,
      hashtags: { select: { hashtagId: true } },
    },
  });
  const postIds = seededPosts.map((post) => post.id);
  const hashtagIds = [
    ...new Set(
      seededPosts.flatMap((post) => post.hashtags.map((tag) => tag.hashtagId)),
    ),
  ];

  await prisma.$transaction(async (transaction) => {
    await transaction.user.deleteMany({ where: { id: { in: userIds } } });
    if (hashtagIds.length > 0) {
      await transaction.hashtag.deleteMany({
        where: { id: { in: hashtagIds }, posts: { none: {} } },
      });
    }
  });
  console.log(
    `Removed seeded data for ${userIds.length} users and ${postIds.length} posts.`,
  );
}

async function cleanCloudinarySeedAssets(): Promise<void> {
  for (const resourceType of ["image", "video"] as const) {
    const result = await cloudinary.api.delete_resources_by_tag("seed", {
      resource_type: resourceType,
    });
    const deletedCount = Object.keys(result.deleted ?? {}).length;
    console.log(
      `Deleted ${deletedCount} Cloudinary ${resourceType} seed assets.`,
    );
  }
}

async function clearUploadCache(): Promise<void> {
  await rm(uploadCachePath, { force: true });
  console.log("Cleared the Cloudinary upload cache.");
}

async function printSeedSummary(
  users: SeedUser[],
  posts: SeedPost[],
  follows: number,
  likes: number,
  comments: number,
  hashtagCount: number,
): Promise<void> {
  const imagePosts = posts.filter(
    (post) => post.mediaType === MediaType.IMAGE,
  ).length;
  const videoPosts = posts.filter(
    (post) => post.mediaType === MediaType.VIDEO,
  ).length;
  const notificationCount = await prisma.notification.count({
    where: { userId: demoUserId },
  });
  console.table([
    { Item: "Users", Count: users.length },
    { Item: "Image posts", Count: imagePosts },
    { Item: "Video posts", Count: videoPosts },
    { Item: "Follows", Count: follows },
    { Item: "Likes", Count: likes },
    { Item: "Comments", Count: comments },
    { Item: "Hashtags", Count: hashtagCount },
    { Item: "Demo notifications", Count: notificationCount },
  ]);
  console.log(`Demo login: demo@seed.reelo.test`);
  console.log(
    `Shared password: ${process.env.SEED_PASSWORD || "Password123!"}`,
  );
}

async function run(): Promise<void> {
  assertSafeEnvironment();
  faker.seed(42);
  const now = new Date();
  const isCleanOnly = process.argv.includes("--clean");

  if (isCleanOnly) {
    await deleteSeededDatabaseRows();
    await cleanCloudinarySeedAssets();
    await clearUploadCache();
    return;
  }

  const password = process.env.SEED_PASSWORD || "Password123!";
  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  await deleteSeededDatabaseRows();
  const users = createUsers(now, passwordHash);
  logProgress("Creating users...", 0, userCount);
  await prisma.user.createMany({ data: users });
  logProgress("Creating users...", users.length, userCount);

  const temporaryDirectory = await mkdtemp(
    path.join(tmpdir(), "reelo-seed-assets-"),
  );
  try {
    const [imageSources, videoSources] = await Promise.all([
      resolveImageSources(temporaryDirectory),
      resolveVideoSources(),
    ]);
    const allSources = [...imageSources, ...videoSources];
    const uploadedAssets = await uploadMedia(allSources);
    const imageAssets = uploadedAssets.filter(
      (asset) => asset.type === "IMAGE",
    );
    const videoAssets = uploadedAssets.filter(
      (asset) => asset.type === "VIDEO",
    );
    if (videoAssets.length === 0) {
      console.warn(
        "No valid videos are available; all demo posts will use images.",
      );
    }

    const posts = createPosts(users, imageAssets, videoAssets, now);
    logProgress("Creating posts...", 0, postCount);
    await createSeedPosts(posts);
    logProgress("Creating posts...", posts.length, postCount);

    const social = createSocialGraph(users, posts, now);
    logProgress("Creating follows...", 0, social.follows.length);
    logProgress("Creating likes...", 0, social.likes.length);
    logProgress("Creating comments...", 0, social.comments.length);
    await createSocialData(users, posts, social, now);
    logProgress(
      "Creating follows...",
      social.follows.length,
      social.follows.length,
    );
    logProgress("Creating likes...", social.likes.length, social.likes.length);
    logProgress(
      "Creating comments...",
      social.comments.length,
      social.comments.length,
    );

    const hashtagCount = new Set(
      posts.flatMap((post) => parseHashtags(post.caption ?? undefined)),
    ).size;
    await printSeedSummary(
      users,
      posts,
      social.follows.length,
      social.likes.length,
      social.comments.length,
      hashtagCount,
    );
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

run()
  .catch((error: unknown) => {
    console.error(`Seed failed: ${safeErrorMessage(error)}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
