import { MediaType, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { cloudinary } from "../config/cloudinary";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { optionalAuth } from "../middleware/optionalAuth";
import { requireAuth } from "../middleware/requireAuth";
import { prisma } from "../lib/prisma";
import {
  buildThumbnailUrl,
  parseHashtags,
  validateCloudinaryAsset,
} from "../lib/cloudinaryAssets";
import { createPostSchema } from "../schemas/media";

const postDetailSelect = {
  id: true,
  mediaUrl: true,
  thumbnailUrl: true,
  mediaType: true,
  caption: true,
  createdAt: true,
  width: true,
  height: true,
  duration: true,
  authorId: true,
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
  hashtags: {
    select: {
      hashtag: { select: { name: true } },
    },
  },
} satisfies Prisma.PostSelect;

export const postsRouter = Router();

postsRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (request, response) => {
    const authorId = request.auth?.userId;
    if (!authorId) {
      throw new HttpError(401, "Authentication required.");
    }

    const input = createPostSchema.parse(request.body);
    if (!input.publicId.startsWith("reelo/posts/")) {
      throw new HttpError(
        400,
        "Post media must be uploaded to the Reelo posts folder.",
      );
    }
    const resourceType =
      input.mediaType === MediaType.VIDEO ? "video" : "image";
    try {
      validateCloudinaryAsset(input.mediaUrl, input.publicId, resourceType);
    } catch (error) {
      throw new HttpError(
        400,
        error instanceof Error ? error.message : "Invalid media URL.",
      );
    }

    const hashtagNames = parseHashtags(input.caption);
    const thumbnailUrl = buildThumbnailUrl(input.publicId, input.mediaType);
    const post = await prisma.$transaction(async (transaction) => {
      const hashtags = await Promise.all(
        hashtagNames.map((name) =>
          transaction.hashtag.upsert({
            where: { name },
            create: { name },
            update: {},
            select: { id: true },
          }),
        ),
      );

      return transaction.post.create({
        data: {
          authorId,
          mediaUrl: input.mediaUrl,
          publicId: input.publicId,
          mediaType: input.mediaType,
          thumbnailUrl,
          caption: input.caption,
          width: input.width,
          height: input.height,
          ...(input.mediaType === MediaType.VIDEO
            ? { duration: input.duration }
            : {}),
          hashtags: {
            create: hashtags.map(({ id }) => ({
              hashtag: { connect: { id } },
            })),
          },
        },
        select: postDetailSelect,
      });
    });

    response.status(201).json({
      post: {
        id: post.id,
        mediaUrl: post.mediaUrl,
        thumbnailUrl: post.thumbnailUrl,
        mediaType: post.mediaType,
        caption: post.caption,
        createdAt: post.createdAt,
        width: post.width,
        height: post.height,
        duration: post.duration,
        author: post.author,
        likesCount: post._count.likes,
        commentsCount: post._count.comments,
        likedByMe: false,
        hashtags: post.hashtags.map(({ hashtag }) => hashtag.name),
      },
    });
  }),
);

postsRouter.get(
  "/:id",
  optionalAuth,
  asyncHandler(async (request, response) => {
    const postId = z.string().min(1).parse(request.params.id);
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: {
        ...postDetailSelect,
        likes: {
          where: { userId: request.auth?.userId ?? "" },
          select: { userId: true },
        },
      },
    });

    if (!post) {
      throw new HttpError(404, "Post not found.");
    }

    response.json({
      post: {
        id: post.id,
        mediaUrl: post.mediaUrl,
        thumbnailUrl: post.thumbnailUrl,
        mediaType: post.mediaType,
        caption: post.caption,
        createdAt: post.createdAt,
        width: post.width,
        height: post.height,
        duration: post.duration,
        author: post.author,
        likesCount: post._count.likes,
        commentsCount: post._count.comments,
        likedByMe: post.likes.length > 0,
        hashtags: post.hashtags.map(({ hashtag }) => hashtag.name),
      },
    });
  }),
);

postsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (request, response) => {
    const postId = z.string().min(1).parse(request.params.id);
    const authorId = request.auth?.userId;
    if (!authorId) {
      throw new HttpError(401, "Authentication required.");
    }

    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        authorId: true,
        publicId: true,
        mediaType: true,
      },
    });

    if (!post) {
      throw new HttpError(404, "Post not found.");
    }
    if (post.authorId !== authorId) {
      throw new HttpError(403, "You can only delete your own posts.");
    }

    if (post.publicId) {
      const resourceType =
        post.mediaType === MediaType.VIDEO ? "video" : "image";
      const result = await cloudinary.uploader.destroy(post.publicId, {
        resource_type: resourceType,
        invalidate: true,
      });
      if (result.result !== "ok" && result.result !== "not found") {
        throw new HttpError(502, "Unable to remove the media from Cloudinary.");
      }
    }

    await prisma.post.delete({ where: { id: post.id } });
    response.json({ message: "Post deleted." });
  }),
);
