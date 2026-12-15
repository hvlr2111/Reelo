import { z } from "zod";

const signatureSchema = z.object({
  cloudName: z.string().min(1),
  apiKey: z.string().min(1),
  timestamp: z.number().int(),
  signature: z.string().min(1),
  folder: z.string().min(1),
  resourceType: z.enum(["image", "video"]),
  uploadUrl: z.string().url(),
  params: z.record(z.string(), z.union([z.string(), z.number()])),
});

const cloudinaryResponseSchema = z.object({
  secure_url: z.string().url(),
  public_id: z.string().min(1),
  width: z.number().positive(),
  height: z.number().positive(),
  duration: z.number().positive().optional(),
  resource_type: z.enum(["image", "video"]),
});

export type UploadPurpose = "post" | "avatar";
export type UploadResourceType = "image" | "video";
export type CloudinaryUpload = z.infer<typeof cloudinaryResponseSchema>;
export type UploadProgress = (percentage: number) => void;

const maxImageBytes = 10 * 1024 * 1024;
const maxVideoBytes = 50 * 1024 * 1024;
const imageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const videoTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export function getUploadResourceType(file: File): UploadResourceType {
  if (imageTypes.has(file.type)) return "image";
  if (videoTypes.has(file.type)) return "video";
  throw new Error("Choose a JPEG, PNG, WebP, GIF, MP4, WebM, or MOV file.");
}

export async function validateMediaFile(
  file: File,
  purpose: UploadPurpose = "post",
  signal?: AbortSignal,
): Promise<{ resourceType: UploadResourceType; duration?: number }> {
  if (signal?.aborted) {
    throw new DOMException("Upload cancelled.", "AbortError");
  }
  const resourceType = getUploadResourceType(file);

  if (purpose === "avatar" && resourceType !== "image") {
    throw new Error("Profile photos must be an image.");
  }

  const maxBytes = resourceType === "image" ? maxImageBytes : maxVideoBytes;
  if (file.size > maxBytes) {
    throw new Error(
      `${resourceType === "image" ? "Images" : "Videos"} must be ${resourceType === "image" ? "10" : "50"} MB or smaller.`,
    );
  }

  if (resourceType === "image") return { resourceType };

  const videoUrl = URL.createObjectURL(file);
  try {
    const duration = await readVideoDuration(videoUrl, signal);
    if (duration > 60) {
      throw new Error("Videos must be 60 seconds or shorter.");
    }
    return { resourceType, duration };
  } finally {
    URL.revokeObjectURL(videoUrl);
  }
}

function readVideoDuration(
  source: string,
  signal?: AbortSignal,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const cancel = () => {
      clean();
      reject(new DOMException("Upload cancelled.", "AbortError"));
    };
    const clean = () => {
      window.clearTimeout(timeout);
      signal?.removeEventListener("abort", cancel);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
    };
    const timeout = window.setTimeout(() => {
      clean();
      reject(new Error("Could not read the video duration. Try another file."));
    }, 15_000);
    signal?.addEventListener("abort", cancel, { once: true });

    video.preload = "metadata";
    video.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      const duration = video.duration;
      clean();
      if (!Number.isFinite(duration)) {
        reject(new Error("Could not read the video duration."));
        return;
      }
      resolve(duration);
    };
    video.onerror = () => {
      window.clearTimeout(timeout);
      clean();
      reject(new Error("Could not read the video duration. Try another file."));
    };
    video.src = source;
  });
}

async function getUploadSignature(
  purpose: UploadPurpose,
  resourceType: UploadResourceType,
  signal?: AbortSignal,
) {
  const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";
  const response = await fetch(`${apiUrl}/uploads/sign`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose, resourceType }),
    signal,
  });
  const body: unknown = await response.json();

  if (!response.ok) {
    const parsedError = z.object({ error: z.string() }).safeParse(body);
    throw new Error(
      parsedError.success
        ? parsedError.data.error
        : "Unable to prepare upload.",
    );
  }

  const parsed = signatureSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The server returned an invalid upload signature.");
  }
  return parsed.data;
}

function uploadWithProgress(
  file: File,
  signature: z.infer<typeof signatureSchema>,
  onProgress: UploadProgress,
  signal?: AbortSignal,
): Promise<CloudinaryUpload> {
  let abortUpload: (() => void) | undefined;
  return new Promise<CloudinaryUpload>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();

    formData.append("file", file);
    formData.append("api_key", signature.apiKey);
    formData.append("timestamp", String(signature.timestamp));
    formData.append("signature", signature.signature);
    for (const [key, value] of Object.entries(signature.params)) {
      formData.append(key, String(value));
    }

    abortUpload = () => xhr.abort();
    if (signal?.aborted) {
      reject(new DOMException("Upload cancelled.", "AbortError"));
      return;
    }
    signal?.addEventListener("abort", abortUpload, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onerror = () => reject(new Error("Cloudinary upload failed."));
    xhr.onabort = () =>
      reject(new DOMException("Upload cancelled.", "AbortError"));
    xhr.onload = () => {
      let body: unknown;
      try {
        body = JSON.parse(xhr.responseText) as unknown;
      } catch {
        reject(new Error("Cloudinary returned an invalid response."));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        const parsedError = z
          .object({ error: z.object({ message: z.string() }) })
          .safeParse(body);
        reject(
          new Error(
            parsedError.success
              ? parsedError.data.error.message
              : "Cloudinary upload failed.",
          ),
        );
        return;
      }

      const parsed = cloudinaryResponseSchema.safeParse(body);
      if (!parsed.success) {
        reject(new Error("Cloudinary returned an invalid upload response."));
        return;
      }
      onProgress(100);
      resolve(parsed.data);
    };

    xhr.open("POST", signature.uploadUrl);
    xhr.send(formData);
  }).finally(() => {
    if (abortUpload) signal?.removeEventListener("abort", abortUpload);
  });
}

export async function uploadToCloudinary(
  file: File,
  purpose: UploadPurpose,
  onProgress: UploadProgress,
  signal?: AbortSignal,
): Promise<CloudinaryUpload> {
  const { resourceType } = await validateMediaFile(file, purpose, signal);
  if (signal?.aborted) {
    throw new DOMException("Upload cancelled.", "AbortError");
  }
  const signature = await getUploadSignature(purpose, resourceType, signal);
  return uploadWithProgress(file, signature, onProgress, signal);
}
