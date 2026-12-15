import { Prisma } from "@prisma/client";
import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { optionalAuth } from "../middleware/optionalAuth";
import { requireAuth } from "../middleware/requireAuth";
import { prisma } from "../lib/prisma";

const feedCursorSchema = z.object({
  createdAt: z.string().datetime(),
  id: z.string().min(1).max(64),
});

const exploreCursorSchema = z.object({
  offset: z.number().int().min(0).max(200),
  ids: z.array(z.string().min(1).max(64)).max(200),
});

const feedItemSelect = {
  id: true,
  mediaUrl: true,
  thumbnailUrl: true,
  mediaType: true,
  width: true,
  height: true,
  duration: true,
  caption: true,
  createdAt: true,
  author: {
    select: {
      id: true,
      username: true,
      avatarUrl: true,
    },
  },
  _count: {
    select: {
      likes: true,
      comments: true,
    },
  },
  likes: {
    where: { userId: "" },
    select: { userId: true },
  },
} satisfies Prisma.PostSelect;

const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(10),
  cursor: z.string().max(16_000).optional(),
});

function parsePage(request: Request) {
  return pageSchema.parse(request.query);
}

function encodeCursor(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeCursor<T>(value: string, schema: z.ZodType<T>): T {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    return schema.parse(parsed);
  } catch {
    throw new HttpError(400, "Invalid feed cursor.");
  }
}

function selectForViewer(viewerId?: string): Prisma.PostSelect {
  return {
    ...feedItemSelect,
    likes: {
      where: { userId: viewerId ?? "__guest__" },
      select: { userId: true },
    },
  };
}

function mapFeedItem(
  post: Prisma.PostGetPayload<{ select: typeof feedItemSelect }>,
) {
  return {
    id: post.id,
    mediaUrl: post.mediaUrl,
    thumbnailUrl: post.thumbnailUrl,
    mediaType: post.mediaType,
    width: post.width,
    height: post.height,
    duration: post.duration,
    caption: post.caption,
    createdAt: post.createdAt,
    author: post.author,
    likesCount: post._count.likes,
    commentsCount: post._count.comments,
    likedByMe: post.likes.length > 0,
  };
}

function buildTimeCursor(post: { id: string; createdAt: Date }): string {
  return encodeCursor({
    id: post.id,
    createdAt: post.createdAt.toISOString(),
  });
}

function getTag(request: Request): string {
  return z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/, "Invalid hashtag.")
    .parse(request.params.tag)
    .toLowerCase();
}

export const feedRouter = Router();

feedRouter.get(
  "/feed",
  requireAuth,
  asyncHandler(async (request, response) => {
    const viewerId = request.auth?.userId;
    if (!viewerId) throw new HttpError(401, "Authentication required.");
    const { limit, cursor: cursorToken } = parsePage(request);
    const cursor = cursorToken
      ? decodeCursor(cursorToken, feedCursorSchema)
      : undefined;
    const followed = await prisma.follow.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    });
    const authorIds = [
      viewerId,
      ...followed.map((follow) => follow.followingId),
    ];
    const posts = await prisma.post.findMany({
      where: {
        authorId: { in: authorIds },
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  id: { lt: cursor.id },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      select: selectForViewer(viewerId),
    });

    const hasMore = posts.length > limit;
    const items = posts.slice(0, limit);
    response.json({
      items: items.map((post) => mapFeedItem(post)),
      nextCursor: hasMore ? buildTimeCursor(items[items.length - 1]!) : null,
    });
  }),
);

feedRouter.get(
  "/explore",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const { limit, cursor: cursorToken } = parsePage(request);
    const cursor = cursorToken
      ? decodeCursor(cursorToken, exploreCursorSchema)
      : undefined;

    if (cursor) {
      const pageIds = cursor.ids.slice(cursor.offset, cursor.offset + limit);
      const posts = await prisma.post.findMany({
        where: { id: { in: pageIds } },
        select: selectForViewer(request.auth?.userId),
      });
      const byId = new Map(posts.map((post) => [post.id, post]));
      const items = pageIds.flatMap((id) => {
        const post = byId.get(id);
        return post ? [mapFeedItem(post)] : [];
      });
      const nextOffset = cursor.offset + pageIds.length;
      response.json({
        items,
        nextCursor:
          nextOffset < cursor.ids.length
            ? encodeCursor({ ids: cursor.ids, offset: nextOffset })
            : null,
      });
      return;
    }

    const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const viewerId = request.auth?.userId;
    const followed = viewerId
      ? await prisma.follow.findMany({
          where: { followerId: viewerId },
          select: { followingId: true },
        })
      : [];
    const excludedIds = [
      ...(viewerId ? [viewerId] : []),
      ...followed.map((follow) => follow.followingId),
    ];
    const candidates = await prisma.post.findMany({
      where: {
        createdAt: { gte: cutoff },
        ...(excludedIds.length > 0 ? { authorId: { notIn: excludedIds } } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
      select: selectForViewer(viewerId),
    });

    const now = Date.now();
    const ranked = candidates
      .map((post) => ({
        post,
        score:
          (post._count.likes * 2 + post._count.comments * 3 + 1) /
          (Math.max(0, (now - post.createdAt.getTime()) / 3_600_000) + 2) **
            1.3,
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.post.createdAt.getTime() - a.post.createdAt.getTime() ||
          b.post.id.localeCompare(a.post.id),
      );
    const orderedPosts =
      ranked.length < 10
        ? [...candidates].sort(
            (a, b) =>
              b.createdAt.getTime() - a.createdAt.getTime() ||
              b.id.localeCompare(a.id),
          )
        : ranked.map(({ post }) => post);

    // Store the ranked IDs in the cursor so later pages keep this page-one ordering
    // even if likes, comments, or newly published posts change while scrolling.
    const ids = orderedPosts.map((post) => post.id);
    const items = orderedPosts.slice(0, limit);
    const nextOffset = items.length;
    response.json({
      items: items.map((post) => mapFeedItem(post)),
      nextCursor:
        nextOffset < ids.length
          ? encodeCursor({ ids, offset: nextOffset })
          : null,
    });
  }),
);

feedRouter.get(
  "/tags/:tag/posts",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const tag = getTag(request);
    const { limit, cursor: cursorToken } = parsePage(request);
    const cursor = cursorToken
      ? decodeCursor(cursorToken, feedCursorSchema)
      : undefined;
    const posts = await prisma.post.findMany({
      where: {
        hashtags: { some: { hashtag: { name: tag } } },
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  id: { lt: cursor.id },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      select: selectForViewer(request.auth?.userId),
    });

    const hasMore = posts.length > limit;
    const items = posts.slice(0, limit);
    response.json({
      items: items.map((post) => mapFeedItem(post)),
      nextCursor: hasMore ? buildTimeCursor(items[items.length - 1]!) : null,
    });
  }),
);
