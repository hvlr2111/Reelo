import { Prisma } from "@prisma/client";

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
) {
  if (input.actorId === input.userId) return null;

  const { actorId, userId, type } = input;
  const data = {
    actorId,
    userId,
    type,
    ...("postId" in input ? { postId: input.postId } : {}),
    ...("commentId" in input ? { commentId: input.commentId } : {}),
  };

  if (type === "COMMENT") {
    return transaction.notification.upsert({
      where: { commentId: input.commentId },
      create: data,
      update: {},
    });
  }

  const id =
    type === "LIKE"
      ? `like_${actorId}_${input.postId}`
      : `follower_${actorId}_${userId}`;
  return transaction.notification.upsert({
    where: { id },
    create: { id, ...data },
    update: {},
  });
}
