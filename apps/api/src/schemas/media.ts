import { z } from "zod";

export const uploadSignSchema = z
  .object({
    purpose: z.enum(["post", "avatar"]),
    resourceType: z.enum(["image", "video"]),
  })
  .strict()
  .refine(
    (value) => value.purpose !== "avatar" || value.resourceType === "image",
    {
      message: "Avatar uploads must be images.",
      path: ["resourceType"],
    },
  );

const cloudinaryAssetSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9_/-]+$/, "Invalid Cloudinary public ID.");

export const createPostSchema = z
  .object({
    mediaUrl: z.string().url().max(2048),
    publicId: cloudinaryAssetSchema,
    mediaType: z.enum(["IMAGE", "VIDEO"]),
    width: z.number().int().positive().max(20_000),
    height: z.number().int().positive().max(20_000),
    duration: z.number().positive().max(60).optional(),
    caption: z.string().max(2200).optional(),
  })
  .strict()
  .refine(
    (post) =>
      (post.mediaType === "VIDEO" && post.duration !== undefined) ||
      post.mediaType === "IMAGE",
    {
      message: "Video duration is required.",
      path: ["duration"],
    },
  );

export const updateAvatarSchema = z.union([
  z
    .object({
      avatarUrl: z.string().url().max(2048),
      publicId: cloudinaryAssetSchema,
    })
    .strict(),
  z.object({ remove: z.literal(true) }).strict(),
]);
