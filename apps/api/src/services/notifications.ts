import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { emitToUser, isSocketInitialized } from "../socket";

export interface NotificationDispatch {
  id: string;
  userId: string;
  created: boolean;
}

type NotificationInput =
  | {
      type: "LIKE";
      actorId: string;
      userId: string;
      postId: string;
    }
  | {
      type: "COMMENT";
      actorId: string;
      userId: string;
      postId: string;
      commentId: string;
    }
  | {
      type: "NEW_FOLLOWER";
      actorId: string;
      userId: string;
    };

export async function createNotification(
  transaction: Prisma.TransactionClient,
  input: NotificationInput,
): Promise<NotificationDispatch | null> {
  if (input.actorId === input.userId) return null;

  const { actorId, userId, type } = input;
  const data = {
    actorId,
    userId,
    type,
    ...("postId" in input ? { postId: input.postId } : {}),
    ...("commentId" in input ? { commentId: input.commentId } : {}),
  };

  const where =
    type === "COMMENT"
      ? { commentId: input.commentId }
      : {
          id:
            type === "LIKE"
              ? `like_${actorId}_${input.postId}`
              : `follower_${actorId}_${userId}`,
        };
  const createData = {
    ...("id" in where ? { id: where.id } : {}),
    ...data,
  };
  const result = await transaction.notification.createMany({
    data: createData,
    skipDuplicates: true,
  });
  const notification = await transaction.notification.findUnique({
    where,
    select: { id: true },
  });
  if (!notification) {
    throw new Error("Notification insert did not produce a notification.");
  }

  return { id: notification.id, userId, created: result.count > 0 };
}

export async function publishCreatedNotification(
  dispatch: NotificationDispatch | null,
): Promise<void> {
  if (!dispatch?.created || !isSocketInitialized()) return;

  try {
    const notification = await prisma.notification.findUnique({
      where: { id: dispatch.id },
      select: {
        id: true,
        type: true,
        read: true,
        createdAt: true,
        userId: true,
        actor: { select: { id: true, username: true, avatarUrl: true } },
        post: { select: { id: true, thumbnailUrl: true } },
      },
    });
    if (!notification) return;

    let isFollowing = false;
    if (notification.type === "NEW_FOLLOWER") {
      isFollowing = Boolean(
        await prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: notification.userId,
              followingId: notification.actor.id,
            },
          },
          select: { followerId: true },
        }),
      );
    }

    const unreadCount = await prisma.notification.count({
      where: { userId: notification.userId, read: false },
    });
    const { userId, ...payload } = notification;
    emitToUser(userId, "notification:new", { ...payload, isFollowing });
    emitToUser(userId, "notification:unread-count", { count: unreadCount });
  } catch (error) {
    console.error("Unable to publish new notification.", error);
  }
}

export async function publishRemovedNotifications(
  notifications: Array<{ id: string; userId: string }>,
): Promise<void> {
  if (notifications.length === 0 || !isSocketInitialized()) return;

  try {
    for (const notification of notifications) {
      emitToUser(notification.userId, "notification:removed", {
        id: notification.id,
      });
    }
    const userIds = [...new Set(notifications.map(({ userId }) => userId))];
    await Promise.all(
      userIds.map(async (userId) => {
        const count = await prisma.notification.count({
          where: { userId, read: false },
        });
        emitToUser(userId, "notification:unread-count", { count });
      }),
    );
  } catch (error) {
    console.error("Unable to publish notification removal.", error);
  }
}

export async function publishUnreadCount(userId: string): Promise<void> {
  if (!isSocketInitialized()) return;
  try {
    const count = await prisma.notification.count({
      where: { userId, read: false },
    });
    emitToUser(userId, "notification:unread-count", { count });
  } catch (error) {
    console.error("Unable to publish notification unread count.", error);
  }
}
