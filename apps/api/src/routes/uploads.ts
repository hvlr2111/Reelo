import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { cloudinary } from "../config/cloudinary";
import { env } from "../config/env";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth } from "../middleware/requireAuth";
import { uploadSignSchema } from "../schemas/media";

export const uploadsRouter = Router();

const signRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_request, response) => {
    response
      .status(429)
      .json({ error: "Too many upload requests. Try again later." });
  },
});

uploadsRouter.post(
  "/sign",
  signRateLimit,
  requireAuth,
  asyncHandler(async (request, response) => {
    const { purpose, resourceType } = uploadSignSchema.parse(request.body);
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = purpose === "avatar" ? "reelo/avatars" : "reelo/posts";
    const uploadPreset =
      resourceType === "image"
        ? env.CLOUDINARY_IMAGE_UPLOAD_PRESET
        : env.CLOUDINARY_VIDEO_UPLOAD_PRESET;
    const params: Record<string, string | number> = {
      timestamp,
      folder,
      upload_preset: uploadPreset,
      allowed_formats:
        resourceType === "image" ? "jpg,jpeg,png,webp,gif" : "mp4,webm,mov",
    };

    if (purpose === "avatar") {
      params.eager = "c_fill,g_face,h_400,w_400";
    }

    response.json({
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      timestamp,
      signature: cloudinary.utils.api_sign_request(
        params,
        env.CLOUDINARY_API_SECRET,
      ),
      folder,
      resourceType,
      uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
      params,
    });
  }),
);
