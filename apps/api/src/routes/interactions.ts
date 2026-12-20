import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { optionalAuth } from "../middleware/optionalAuth";
import { requireAuth } from "../middleware/requireAuth";
import { prisma } from "../lib/prisma";
import {
  createNotification,
  publishCreatedNotification,
  publishRemovedNotifications,
} from "../services/notifications";

const pageSchema = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const commentInputSchema = z
  .object({
    text: z.string().trim().min(1).max(500),
  })
  .strict();

const commentCursorSchema = z.object({
  id: z.string().min(1).max(64),
  createdAt: z.string().datetime(),
});

const likesCursorSchema = z.object({
  userId: z.string().min(1).max(64),
  createdAt: z.string().datetime(),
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
    throw new HttpError(400, "Invalid pagination cursor.");
  }
}

function getPostId(request: Request): string {
  return z.string().min(1).max(64).parse(request.params.id);
}

function getCommentId(request: Request): string {
  return z.string().min(1).max(64).parse(request.params.id);
}

function mapComment(
  comment: {
    id: string;
    text: string;
    createdAt: Date;
    user: { id: string; username: string; avatarUrl: string | null };
    userId: string;
  },
  viewerId?: string,
) {
  return {
    id: comment.id,
    text: comment.text,
    createdAt: comment.createdAt,
    author: comment.user,
    isMine: viewerId !== undefined && viewerId === comment.userId,
  };
}

const commentRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (request) => request.auth?.userId ?? "unauthenticated",
  handler: (_request, response) => {
    response
      .status(429)
      .json({ error: "Too many comments. Please try again later." });
  },
});

export const postInteractionsRouter = Router();
export const commentsRouter = Router();

postInteractionsRouter.post(
  "/:id/like",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) throw new HttpError(401, "Authentication required.");
    const postId = getPostId(request);

    const { result, notification } = await prisma.$transaction(
      async (transaction) => {
        const post = await transaction.post.findUnique({
          where: { id: postId },
          select: { id: true, authorId: true },
        });
        if (!post) throw new HttpError(404, "Post not found.");

        await transaction.like.upsert({
          where: { userId_postId: { userId, postId } },
          create: { userId, postId },
          update: {},
        });
        const notification = await createNotification(transaction, {
          type: "LIKE",
          actorId: userId,
          userId: post.authorId,
          postId,
        });
        const likesCount = await transaction.like.count({ where: { postId } });
        return { result: { liked: true, likesCount }, notification };
      },
    );

    await publishCreatedNotification(notification);
    response.json(result);
  }),
);

postInteractionsRouter.delete(
  "/:id/like",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) throw new HttpError(401, "Authentication required.");
    const postId = getPostId(request);

    const { result, removed } = await prisma.$transaction(
      async (transaction) => {
        const post = await transaction.post.findUnique({
          where: { id: postId },
          select: { id: true },
        });
        if (!post) throw new HttpError(404, "Post not found.");

        await transaction.like.deleteMany({ where: { userId, postId } });
        const where = { type: "LIKE" as const, actorId: userId, postId };
        const removed = await transaction.notification.findMany({
          where,
          select: { id: true, userId: true },
        });
        await transaction.notification.deleteMany({ where });
        const likesCount = await transaction.like.count({ where: { postId } });
        return { result: { liked: false, likesCount }, removed };
      },
    );

    await publishRemovedNotifications(removed);
    response.json(result);
  }),
);

postInteractionsRouter.get(
  "/:id/likes",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const postId = getPostId(request);
    const { cursor: cursorToken, limit } = parsePage(request);
    const cursor = cursorToken
      ? decodeCursor(cursorToken, likesCursorSchema)
      : undefined;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!post) throw new HttpError(404, "Post not found.");

    const likes = await prisma.like.findMany({
      where: {
        postId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  userId: { lt: cursor.userId },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { userId: "desc" }],
      take: limit + 1,
      select: {
        userId: true,
        createdAt: true,
        user: { select: { id: true, username: true, avatarUrl: true } },
      },
    });

    const hasMore = likes.length > limit;
    const items = likes.slice(0, limit);
    const viewerId = request.auth?.userId;
    const followedIds = new Set(
      viewerId && items.length > 0
        ? (
            await prisma.follow.findMany({
              where: {
                followerId: viewerId,
                followingId: { in: items.map((like) => like.userId) },
              },
              select: { followingId: true },
            })
          ).map((follow) => follow.followingId)
        : [],
    );

    response.json({
      items: items.map((like) => ({
        ...like.user,
        isFollowing: followedIds.has(like.userId),
      })),
      nextCursor: hasMore
        ? encodeCursor({
            userId: items[items.length - 1]!.userId,
            createdAt: items[items.length - 1]!.createdAt.toISOString(),
          })
        : null,
    });
  }),
);

postInteractionsRouter.get(
  "/:id/comments",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const postId = getPostId(request);
    const { cursor: cursorToken, limit } = parsePage(request);
    const cursor = cursorToken
      ? decodeCursor(cursorToken, commentCursorSchema)
      : undefined;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!post) throw new HttpError(404, "Post not found.");

    const comments = await prisma.comment.findMany({
      where: {
        postId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { gt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  id: { gt: cursor.id },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit + 1,
      select: {
        id: true,
        text: true,
        userId: true,
        createdAt: true,
        user: { select: { id: true, username: true, avatarUrl: true } },
      },
    });

    const hasMore = comments.length > limit;
    const items = comments.slice(0, limit);
    response.json({
      items: items.map((comment) => mapComment(comment, request.auth?.userId)),
      nextCursor: hasMore
        ? encodeCursor({
            id: items[items.length - 1]!.id,
            createdAt: items[items.length - 1]!.createdAt.toISOString(),
          })
        : null,
    });
  }),
);

postInteractionsRouter.post(
  "/:id/comments",
  requireAuth,
  commentRateLimit,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) throw new HttpError(401, "Authentication required.");
    const postId = getPostId(request);
    const { text } = commentInputSchema.parse(request.body);

    const { comment, notification } = await prisma.$transaction(
      async (transaction) => {
        const post = await transaction.post.findUnique({
          where: { id: postId },
          select: { id: true, authorId: true },
        });
        if (!post) throw new HttpError(404, "Post not found.");

        const created = await transaction.comment.create({
          data: { postId, userId, text },
          select: {
            id: true,
            text: true,
            userId: true,
            createdAt: true,
            user: { select: { id: true, username: true, avatarUrl: true } },
          },
        });
        const notification = await createNotification(transaction, {
          type: "COMMENT",
          actorId: userId,
          userId: post.authorId,
          postId,
          commentId: created.id,
        });
        return { comment: created, notification };
      },
    );

    await publishCreatedNotification(notification);
    response.status(201).json(mapComment(comment, userId));
  }),
);

commentsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) throw new HttpError(401, "Authentication required.");
    const commentId = getCommentId(request);

    const removed = await prisma.$transaction(async (transaction) => {
      const comment = await transaction.comment.findUnique({
        where: { id: commentId },
        select: {
          id: true,
          userId: true,
          post: { select: { authorId: true } },
        },
      });
      if (!comment) throw new HttpError(404, "Comment not found.");
      if (comment.userId !== userId && comment.post.authorId !== userId) {
        throw new HttpError(403, "You cannot delete this comment.");
      }

      const notifications = await transaction.notification.findMany({
        where: { commentId: comment.id },
        select: { id: true, userId: true },
      });
      await transaction.notification.deleteMany({
        where: { commentId: comment.id },
      });
      await transaction.comment.delete({ where: { id: comment.id } });
      return notifications;
    });

    await publishRemovedNotifications(removed);
    response.status(204).send();
  }),
);
