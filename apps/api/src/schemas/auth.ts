import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must not exceed 72 characters.")
  .refine(
    (password) => new TextEncoder().encode(password).byteLength <= 72,
    "Password must not exceed 72 bytes.",
  );

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters.")
      .max(30, "Username must not exceed 30 characters.")
      .regex(/^[a-zA-Z0-9_]+$/, "Use only letters, numbers, and underscores.")
      .transform((username) => username.toLowerCase()),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .max(254, "Email is too long.")
      .transform((email) => email.toLowerCase()),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .max(254, "Email is too long.")
      .transform((email) => email.toLowerCase()),
    password: passwordSchema,
  })
  .strict();
