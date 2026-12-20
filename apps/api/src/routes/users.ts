import { Prisma } from "@prisma/client";
import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { cloudinary } from "../config/cloudinary";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { optionalAuth } from "../middleware/optionalAuth";
import { requireAuth } from "../middleware/requireAuth";
import { prisma } from "../lib/prisma";
import {
  paginationSchema,
  profileUsernameSchema,
  updateProfileSchema,
} from "../schemas/users";
import { updateAvatarSchema } from "../schemas/media";
import { validateCloudinaryAsset } from "../lib/cloudinaryAssets";
import {
  createNotification,
  publishCreatedNotification,
  publishRemovedNotifications,
} from "../services/notifications";

const publicUserSelect = {
  id: true,
  username: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

const profileSelect = {
  id: true,
  username: true,
  bio: true,
  avatarUrl: true,
  createdAt: true,
  _count: {
    select: {
      posts: true,
      followers: true,
      following: true,
    },
  },
} satisfies Prisma.UserSelect;

const postSelect = {
  id: true,
  mediaUrl: true,
  thumbnailUrl: true,
  mediaType: true,
  duration: true,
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

function postSelectForViewer(viewerId?: string): Prisma.PostSelect {
  return {
    ...postSelect,
    likes: {
      where: { userId: viewerId ?? "__guest__" },
      select: { userId: true },
    },
  };
}

type UserListItem = {
  id: string;
  username: string;
  avatarUrl: string | null;
};

function getUsername(request: Request): string {
  return profileUsernameSchema.parse(request.params.username);
}

async function findProfile(username: string) {
  const profile = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" } },
    select: profileSelect,
  });

  if (!profile) {
    throw new HttpError(404, "User not found.");
  }

  return profile;
}

async function getFollowedUserIds(
  viewerId: string | undefined,
  userIds: string[],
): Promise<Set<string>> {
  if (!viewerId || userIds.length === 0) {
    return new Set();
  }

  const follows = await prisma.follow.findMany({
    where: { followerId: viewerId, followingId: { in: userIds } },
    select: { followingId: true },
  });

  return new Set(follows.map((follow) => follow.followingId));
}

function mapUserList(items: UserListItem[], followedIds: Set<string>) {
  return items.map((user) => ({
    ...user,
    isFollowing: followedIds.has(user.id),
  }));
}

export const usersRouter = Router();

usersRouter.get(
  "/suggestions",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) {
      throw new HttpError(401, "Authentication required.");
    }

    const suggestions = await prisma.user.findMany({
      where: {
        id: { not: userId },
        following: { none: { followerId: userId } },
      },
      orderBy: { followers: { _count: "desc" } },
      take: 5,
      select: publicUserSelect,
    });

    response.json({
      items: mapUserList(
        suggestions,
        await getFollowedUserIds(
          userId,
          suggestions.map((user) => user.id),
        ),
      ),
    });
  }),
);

usersRouter.patch(
  "/me/avatar",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) {
      throw new HttpError(401, "Authentication required.");
    }

    const input = updateAvatarSchema.parse(request.body);
    if ("avatarUrl" in input) {
      if (!input.publicId.startsWith("reelo/avatars/")) {
        throw new HttpError(
          400,
          "Profile photos must be uploaded to the Reelo avatars folder.",
        );
      }
      try {
        validateCloudinaryAsset(input.avatarUrl, input.publicId, "image");
      } catch (error) {
        throw new HttpError(
          400,
          error instanceof Error ? error.message : "Invalid avatar URL.",
        );
      }
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarPublicId: true },
    });
    if (!currentUser) {
      throw new HttpError(401, "Authentication required.");
    }

    if (
      currentUser.avatarPublicId &&
      ("publicId" in input
        ? currentUser.avatarPublicId !== input.publicId
        : true)
    ) {
      const result = await cloudinary.uploader.destroy(
        currentUser.avatarPublicId,
        { resource_type: "image", invalidate: true },
      );
      if (result.result !== "ok" && result.result !== "not found") {
        throw new HttpError(502, "Unable to remove the previous avatar.");
      }
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data:
        "avatarUrl" in input
          ? { avatarUrl: input.avatarUrl, avatarPublicId: input.publicId }
          : { avatarUrl: null, avatarPublicId: null },
      select: {
        id: true,
        username: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    response.json({ user });
  }),
);

usersRouter.patch(
  "/me",
  requireAuth,
  asyncHandler(async (request, response) => {
    const userId = request.auth?.userId;
    if (!userId) {
      throw new HttpError(401, "Authentication required.");
    }

    const input = updateProfileSchema.parse(request.body);

    if (input.username) {
      const existing = await prisma.user.findFirst({
        where: {
          username: { equals: input.username, mode: "insensitive" },
          id: { not: userId },
        },
        select: { id: true },
      });

      if (existing) {
        throw new HttpError(409, "That username is already taken.");
      }
    }

    try {
      const user = await prisma.user.update({
        where: { id: userId },
        data: input,
        select: {
          id: true,
          username: true,
          bio: true,
          avatarUrl: true,
          createdAt: true,
        },
      });

      response.json({ user });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new HttpError(409, "That username is already taken.");
      }
      throw error;
    }
  }),
);

usersRouter.get(
  "/:username/followers",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const profile = await findProfile(getUsername(request));
    const { cursor, limit } = paginationSchema.parse(request.query);
    const follows = await prisma.follow.findMany({
      where: {
        followingId: profile.id,
        ...(cursor ? { followerId: { gt: cursor } } : {}),
      },
      orderBy: { followerId: "asc" },
      take: limit + 1,
      select: {
        followerId: true,
        follower: { select: publicUserSelect },
      },
    });

    const hasMore = follows.length > limit;
    const page = follows.slice(0, limit);
    const items = page.map((follow) => follow.follower);
    const followedIds = await getFollowedUserIds(
      request.auth?.userId,
      items.map((user) => user.id),
    );

    response.json({
      items: mapUserList(items, followedIds),
      nextCursor: hasMore ? page[page.length - 1]?.followerId : null,
    });
  }),
);

usersRouter.get(
  "/:username/following",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const profile = await findProfile(getUsername(request));
    const { cursor, limit } = paginationSchema.parse(request.query);
    const follows = await prisma.follow.findMany({
      where: {
        followerId: profile.id,
        ...(cursor ? { followingId: { gt: cursor } } : {}),
      },
      orderBy: { followingId: "asc" },
      take: limit + 1,
      select: {
        followingId: true,
        following: { select: publicUserSelect },
      },
    });

    const hasMore = follows.length > limit;
    const page = follows.slice(0, limit);
    const items = page.map((follow) => follow.following);
    const followedIds = await getFollowedUserIds(
      request.auth?.userId,
      items.map((user) => user.id),
    );

    response.json({
      items: mapUserList(items, followedIds),
      nextCursor: hasMore ? page[page.length - 1]?.followingId : null,
    });
  }),
);

usersRouter.get(
  "/:username/posts",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const profile = await findProfile(getUsername(request));
    const { cursor, limit } = paginationSchema.parse(request.query);
    const posts = await prisma.post.findMany({
      where: { authorId: profile.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
      select: postSelectForViewer(request.auth?.userId),
    });

    const hasMore = posts.length > limit;
    const items = posts.slice(0, limit);
    response.json({
      items: items.map((post) => ({
        id: post.id,
        mediaUrl: post.mediaUrl,
        thumbnailUrl: post.thumbnailUrl,
        mediaType: post.mediaType,
        duration: post.duration,
        likesCount: post._count.likes,
        commentsCount: post._count.comments,
        likedByMe: post.likes.length > 0,
      })),
      nextCursor: hasMore ? items[items.length - 1]?.id : null,
    });
  }),
);

usersRouter.get(
  "/:username",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const profile = await findProfile(getUsername(request));
    const viewerId = request.auth?.userId;
    const follow = viewerId
      ? await prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: viewerId,
              followingId: profile.id,
            },
          },
          select: { followerId: true },
        })
      : null;

    response.json({
      id: profile.id,
      username: profile.username,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      createdAt: profile.createdAt,
      postsCount: profile._count.posts,
      followersCount: profile._count.followers,
      followingCount: profile._count.following,
      isFollowing: Boolean(follow),
      isSelf: viewerId === profile.id,
    });
  }),
);

usersRouter.post(
  "/:id/follow",
  requireAuth,
  asyncHandler(async (request, response) => {
    const followerId = request.auth?.userId;
    if (!followerId) {
      throw new HttpError(401, "Authentication required.");
    }
    const followingId = z.string().min(1).parse(request.params.id);
    if (followerId === followingId) {
      throw new HttpError(400, "You cannot follow yourself.");
    }

    const target = await prisma.user.findUnique({
      where: { id: followingId },
      select: { id: true },
    });
    if (!target) {
      throw new HttpError(404, "User not found.");
    }

    const { followersCount, notification } = await prisma.$transaction(
      async (transaction) => {
        await transaction.follow.upsert({
          where: { followerId_followingId: { followerId, followingId } },
          create: { followerId, followingId },
          update: {},
        });
        const notification = await createNotification(transaction, {
          type: "NEW_FOLLOWER",
          actorId: followerId,
          userId: followingId,
        });
        return {
          followersCount: await transaction.follow.count({
            where: { followingId },
          }),
          notification,
        };
      },
    );

    await publishCreatedNotification(notification);
    response.json({ isFollowing: true, followersCount });
  }),
);

usersRouter.delete(
  "/:id/follow",
  requireAuth,
  asyncHandler(async (request, response) => {
    const followerId = request.auth?.userId;
    if (!followerId) {
      throw new HttpError(401, "Authentication required.");
    }
    const followingId = z.string().min(1).parse(request.params.id);
    if (followerId === followingId) {
      throw new HttpError(400, "You cannot unfollow yourself.");
    }

    const target = await prisma.user.findUnique({
      where: { id: followingId },
      select: { id: true },
    });
    if (!target) {
      throw new HttpError(404, "User not found.");
    }

    const { followersCount, removed } = await prisma.$transaction(
      async (transaction) => {
        await transaction.follow.deleteMany({
          where: { followerId, followingId },
        });
        const where = {
          type: "NEW_FOLLOWER" as const,
          actorId: followerId,
          userId: followingId,
        };
        const removed = await transaction.notification.findMany({
          where,
          select: { id: true, userId: true },
        });
        await transaction.notification.deleteMany({ where });
        return {
          followersCount: await transaction.follow.count({
            where: { followingId },
          }),
          removed,
        };
      },
    );

    await publishRemovedNotifications(removed);
    response.json({ isFollowing: false, followersCount });
  }),
);
