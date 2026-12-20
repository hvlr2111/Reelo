import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  CLIENT_ORIGIN: z
    .string()
    .url()
    .default(process.env.WEB_ORIGIN ?? "http://localhost:5173"),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  CLOUDINARY_IMAGE_UPLOAD_PRESET: z.string().default("reelo_images"),
  CLOUDINARY_VIDEO_UPLOAD_PRESET: z.string().default("reelo_videos"),
});

const cloudinaryVariables = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
] as const;
const missingCloudinaryVariables = cloudinaryVariables.filter(
  (key) => !process.env[key]?.trim(),
);

if (missingCloudinaryVariables.length > 0) {
  throw new Error(
    `Cloudinary configuration is required. Set ${missingCloudinaryVariables.join(", ")} in apps/api/.env.`,
  );
}

const parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid API environment configuration: ${issues}`);
}

export const env = parsedEnv.data;
