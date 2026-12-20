import { Router } from "express";
import type { Request } from "express";
import { rateLimit } from "express-rate-limit";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { optionalAuth } from "../middleware/optionalAuth";
import { prisma } from "../lib/prisma";

type UserSearchRow = {
  id: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  followersCount: number;
  rank: number;
};

type HashtagSearchRow = {
  id: string;
  name: string;
  postsCount: number;
  rank: number;
};

type SearchCacheValue = {
  expiresAt: number;
  users: UserSearchRow[];
  hashtags: HashtagSearchRow[];
};

const userCursorSchema = z.object({
  query: z.string().min(2).max(30),
  rank: z.number().int().min(0).max(2),
  followersCount: z.number().int().nonnegative(),
  username: z.string().min(1).max(30),
  id: z.string().min(1).max(64),
});

const hashtagCursorSchema = z.object({
  query: z.string().min(2).max(30),
  rank: z.number().int().min(0).max(2),
  postsCount: z.number().int().nonnegative(),
  name: z.string().min(1).max(64),
  id: z.string().min(1).max(64),
});

const pageSchema = z.object({
  q: z.string(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
  cursor: z.string().max(2_000).optional(),
});

const searchRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

const suggestCache = new Map<string, SearchCacheValue>();
let trendingCache: {
  expiresAt: number;
  items: Array<{ name: string; postsCount: number }>;
} | null = null;

function normalizeQuery(value: string, prefix?: "@" | "#"): string {
  let query = value.trim().toLowerCase();
  if (prefix && query.startsWith(prefix)) query = query.slice(1).trim();
  if (query.startsWith("@") || query.startsWith("#"))
    query = query.slice(1).trim();
  if (query.length < 2)
    throw new HttpError(400, "Search needs at least 2 characters.");
  if (query.length > 30)
    throw new HttpError(400, "Search is limited to 30 characters.");
  return query;
}

function escapeLike(value: string): string {
  return value.replace(/[!%_]/g, (character) => `!${character}`);
}

function encodeCursor(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeCursor<T>(token: string, schema: z.ZodType<T>): T {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(token, "base64url").toString("utf8"),
    );
    return schema.parse(parsed);
  } catch {
    throw new HttpError(400, "Invalid search cursor.");
  }
}

function getViewerId(request: Request): string | undefined {
  return request.auth?.userId;
}

function pageFromRequest(request: Request) {
  return pageSchema.parse(request.query);
}

async function findUsers(
  query: string,
  limit: number,
  cursor?: z.infer<typeof userCursorSchema>,
): Promise<UserSearchRow[]> {
  const escaped = escapeLike(query);
  const contains = `%${escaped}%`;
  const prefix = `${escaped}%`;
  const cursorFilter = cursor
    ? Prisma.sql`WHERE (
        "rank" > ${cursor.rank}
        OR ("rank" = ${cursor.rank} AND "followersCount" < ${cursor.followersCount})
        OR ("rank" = ${cursor.rank} AND "followersCount" = ${cursor.followersCount} AND "username" > ${cursor.username})
        OR ("rank" = ${cursor.rank} AND "followersCount" = ${cursor.followersCount} AND "username" = ${cursor.username} AND "id" > ${cursor.id})
      )`
    : Prisma.empty;

  // These GIN trigram indexes make ILIKE '%term%' searches fast on Neon.
  return prisma.$queryRaw<UserSearchRow[]>(Prisma.sql`
    WITH ranked AS (
      SELECT
        u."id",
        u."username",
        u."avatarUrl",
        LEFT(u."bio", 80) AS "bio",
        COUNT(f."followerId")::int AS "followersCount",
        CASE
          WHEN u."username" ILIKE ${escaped} ESCAPE '!' THEN 0
          WHEN u."username" ILIKE ${prefix} ESCAPE '!' THEN 1
          ELSE 2
        END AS "rank"
      FROM "User" u
      LEFT JOIN "Follow" f ON f."followingId" = u."id"
      WHERE u."username" ILIKE ${contains} ESCAPE '!'
      GROUP BY u."id"
    )
    SELECT "id", "username", "avatarUrl", "bio", "followersCount", "rank"
    FROM ranked
    ${cursorFilter}
    ORDER BY "rank" ASC, "followersCount" DESC, "username" ASC, "id" ASC
    LIMIT ${limit}
  `);
}

async function findHashtags(
  query: string,
  limit: number,
  cursor?: z.infer<typeof hashtagCursorSchema>,
): Promise<HashtagSearchRow[]> {
  const escaped = escapeLike(query);
  const contains = `%${escaped}%`;
  const prefix = `${escaped}%`;
  const cursorFilter = cursor
    ? Prisma.sql`WHERE (
        "rank" > ${cursor.rank}
        OR ("rank" = ${cursor.rank} AND "postsCount" < ${cursor.postsCount})
        OR ("rank" = ${cursor.rank} AND "postsCount" = ${cursor.postsCount} AND "name" > ${cursor.name})
        OR ("rank" = ${cursor.rank} AND "postsCount" = ${cursor.postsCount} AND "name" = ${cursor.name} AND "id" > ${cursor.id})
      )`
    : Prisma.empty;

  return prisma.$queryRaw<HashtagSearchRow[]>(Prisma.sql`
    WITH ranked AS (
      SELECT
        h."id",
        h."name",
        COUNT(ph."postId")::int AS "postsCount",
        CASE
          WHEN h."name" ILIKE ${escaped} ESCAPE '!' THEN 0
          WHEN h."name" ILIKE ${prefix} ESCAPE '!' THEN 1
          ELSE 2
        END AS "rank"
      FROM "Hashtag" h
      LEFT JOIN "PostHashtag" ph ON ph."hashtagId" = h."id"
      WHERE h."name" ILIKE ${contains} ESCAPE '!'
      GROUP BY h."id"
    )
    SELECT "id", "name", "postsCount", "rank"
    FROM ranked
    ${cursorFilter}
    ORDER BY "rank" ASC, "postsCount" DESC, "name" ASC, "id" ASC
    LIMIT ${limit}
  `);
}

async function usersWithViewerState(rows: UserSearchRow[], viewerId?: string) {
  const follows =
    viewerId && rows.length > 0
      ? await prisma.follow.findMany({
          where: {
            followerId: viewerId,
            followingId: { in: rows.map((row) => row.id) },
          },
          select: { followingId: true },
        })
      : [];
  const followedIds = new Set(follows.map((follow) => follow.followingId));

  return rows.map((user) => ({
    id: user.id,
    username: user.username,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    followersCount: user.followersCount,
    isFollowing: followedIds.has(user.id),
    isSelf: viewerId === user.id,
  }));
}

function userCursor(query: string, row: UserSearchRow): string {
  return encodeCursor({
    query,
    rank: row.rank,
    followersCount: row.followersCount,
    username: row.username,
    id: row.id,
  });
}

function hashtagPageCursor(query: string, row: HashtagSearchRow): string {
  return encodeCursor({
    query,
    rank: row.rank,
    postsCount: row.postsCount,
    name: row.name,
    id: row.id,
  });
}

async function getTrendingHashtags() {
  if (trendingCache && trendingCache.expiresAt > Date.now()) {
    return trendingCache.items;
  }
  const recent = await prisma.$queryRaw<
    Array<{ name: string; postsCount: number }>
  >`
    SELECT h."name", COUNT(ph."postId")::int AS "postsCount"
    FROM "Hashtag" h
    JOIN "PostHashtag" ph ON ph."hashtagId" = h."id"
    JOIN "Post" p ON p."id" = ph."postId"
    WHERE p."createdAt" >= NOW() - INTERVAL '7 days'
    GROUP BY h."id"
    ORDER BY "postsCount" DESC, h."name" ASC
    LIMIT 10
  `;
  const items =
    recent.length < 5
      ? await prisma.$queryRaw<Array<{ name: string; postsCount: number }>>`
          SELECT h."name", COUNT(ph."postId")::int AS "postsCount"
          FROM "Hashtag" h
          JOIN "PostHashtag" ph ON ph."hashtagId" = h."id"
          GROUP BY h."id"
          ORDER BY "postsCount" DESC, h."name" ASC
          LIMIT 10
        `
      : recent;
  trendingCache = { expiresAt: Date.now() + 5 * 60_000, items };
  return items;
}

export const searchRouter = Router();

searchRouter.get(
  "/users",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const { q, limit, cursor: token } = pageFromRequest(request);
    const query = normalizeQuery(q, "@");
    const cursor = token ? decodeCursor(token, userCursorSchema) : undefined;
    if (cursor && cursor.query !== query) {
      throw new HttpError(400, "Search cursor does not match this query.");
    }

    const rows = await findUsers(query, limit + 1, cursor);
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    response.json({
      items: await usersWithViewerState(items, getViewerId(request)),
      nextCursor: hasMore ? userCursor(query, items[items.length - 1]!) : null,
    });
  }),
);

searchRouter.get(
  "/hashtags",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const { q, limit, cursor: token } = pageFromRequest(request);
    const query = normalizeQuery(q, "#");
    const cursor = token ? decodeCursor(token, hashtagCursorSchema) : undefined;
    if (cursor && cursor.query !== query) {
      throw new HttpError(400, "Search cursor does not match this query.");
    }

    const rows = await findHashtags(query, limit + 1, cursor);
    const hasMore = rows.length > limit;
    const items = rows
      .slice(0, limit)
      .map(({ name, postsCount }) => ({ name, postsCount }));
    const last = rows[items.length - 1];
    response.json({
      items,
      nextCursor: hasMore && last ? hashtagPageCursor(query, last) : null,
    });
  }),
);

searchRouter.get(
  "/suggest",
  searchRateLimit,
  optionalAuth,
  asyncHandler(async (request, response) => {
    const raw = z.string().parse(request.query.q);
    const query = normalizeQuery(raw);
    let cached = suggestCache.get(query);
    if (!cached || cached.expiresAt <= Date.now()) {
      const [users, hashtags] = await Promise.all([
        findUsers(query, 5),
        findHashtags(query, 5),
      ]);
      cached = { expiresAt: Date.now() + 30_000, users, hashtags };
      suggestCache.set(query, cached);
      for (const [key, value] of suggestCache) {
        if (value.expiresAt <= Date.now()) suggestCache.delete(key);
      }
    }
    response.json({
      users: await usersWithViewerState(cached.users, getViewerId(request)),
      hashtags: cached.hashtags.map(({ name, postsCount }) => ({
        name,
        postsCount,
      })),
    });
  }),
);

searchRouter.get(
  "/trending-hashtags",
  asyncHandler(async (_request, response) => {
    response.json({ items: await getTrendingHashtags() });
  }),
);
