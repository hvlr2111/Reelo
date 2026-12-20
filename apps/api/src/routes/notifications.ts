import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/requireAuth";
import { prisma } from "../lib/prisma";
import { publishUnreadCount } from "../services/notifications";

const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(512).optional(),
});

const cursorSchema = z.object({
  createdAt: z.string().datetime(),
  id: z.string().min(1).max(64),
});

const markReadSchema = z
  .object({
    ids: z.array(z.string().min(1).max(64)).max(100).optional(),
  })
  .strict();

function encodeCursor(value: z.infer<typeof cursorSchema>): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeCursor(value: string): z.infer<typeof cursorSchema> {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    return cursorSchema.parse(parsed);
  } catch {
    throw new HttpError(400, "Invalid notification cursor.");
  }
}

function viewerIdFromRequest(request: Request): string {
  const userId = request.auth?.userId;
  if (!userId) throw new HttpError(401, "Authentication required.");
  return userId;
}

export const notificationsRouter = Router();

notificationsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = viewerIdFromRequest(request);
    const { limit, cursor: token } = pageSchema.parse(request.query);
    const cursor = token ? decodeCursor(token) : undefined;
    const rows = await prisma.notification.findMany({
      where: {
        userId,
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
      select: {
        id: true,
        type: true,
        read: true,
        createdAt: true,
        actor: { select: { id: true, username: true, avatarUrl: true } },
        post: { select: { id: true, thumbnailUrl: true } },
      },
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    const followerIds = items
      .filter((item) => item.type === "NEW_FOLLOWER")
      .map((item) => item.actor.id);
    const follows = new Set(
      followerIds.length > 0
        ? (
            await prisma.follow.findMany({
              where: {
                followerId: userId,
                followingId: { in: followerIds },
              },
              select: { followingId: true },
            })
          ).map((follow) => follow.followingId)
        : [],
    );

    response.json({
      items: items.map((item) => ({
        ...item,
        isFollowing: item.type === "NEW_FOLLOWER" && follows.has(item.actor.id),
      })),
      nextCursor: hasMore
        ? encodeCursor({
            id: items[items.length - 1]!.id,
            createdAt: items[items.length - 1]!.createdAt.toISOString(),
          })
        : null,
    });
  }),
);

notificationsRouter.get(
  "/unread-count",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = viewerIdFromRequest(request);
    const count = await prisma.notification.count({
      where: { userId, read: false },
    });
    response.json({ count });
  }),
);

notificationsRouter.patch(
  "/read",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = viewerIdFromRequest(request);
    const { ids } = markReadSchema.parse(request.body);

    await prisma.$transaction(async (transaction) => {
      if (ids !== undefined) {
        const owned = await transaction.notification.findMany({
          where: { id: { in: ids } },
          select: { id: true, userId: true },
        });
        if (
          owned.length !== ids.length ||
          owned.some((notification) => notification.userId !== userId)
        ) {
          throw new HttpError(
            403,
            "You can only update your own notifications.",
          );
        }
        await transaction.notification.updateMany({
          where: { id: { in: ids }, userId, read: false },
          data: { read: true },
        });
      } else {
        await transaction.notification.updateMany({
          where: { userId, read: false },
          data: { read: true },
        });
      }
    });

    const count = await prisma.notification.count({
      where: { userId, read: false },
    });
    await publishUnreadCount(userId);
    response.json({ count });
  }),
);
