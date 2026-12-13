import { z } from "zod";

const usernamePattern = /^[a-zA-Z0-9_]+$/;

const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(20, "Username must not exceed 20 characters.")
  .regex(usernamePattern, "Use only letters, numbers, and underscores.")
  .transform((username) => username.toLowerCase());

export const profileUsernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(30)
  .regex(usernamePattern)
  .transform((username) => username.toLowerCase());

export const updateProfileSchema = z
  .object({
    username: usernameSchema.optional(),
    bio: z
      .string()
      .trim()
      .max(160, "Bio must not exceed 160 characters.")
      .transform((bio) => bio || null)
      .optional(),
  })
  .strict()
  .refine(
    (profile) => profile.username !== undefined || profile.bio !== undefined,
    "Provide a username or bio to update.",
  );

export const paginationSchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
