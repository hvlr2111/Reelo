import { env } from "../config/env";

export function validateCloudinaryUrl(
  value: string,
  resourceType: "image" | "video",
): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Media URL must be a valid Cloudinary HTTPS URL.");
  }

  const expectedPrefix = `/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload/`;
  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    url.username ||
    url.password ||
    url.port ||
    !url.pathname.startsWith(expectedPrefix)
  ) {
    throw new Error("Media URL must belong to this Reelo Cloudinary account.");
  }

  return url;
}

export function validateCloudinaryAsset(
  value: string,
  publicId: string,
  resourceType: "image" | "video",
): URL {
  const url = validateCloudinaryUrl(value, resourceType);
  const uploadIndex = url.pathname.indexOf("/upload/");
  const encodedAssetPath = url.pathname
    .slice(uploadIndex + "/upload/".length)
    .split("/")
    .filter((segment) => !/^v\d+$/.test(segment) && !segment.includes(","))
    .join("/");
  const decodedAssetPath = decodeURIComponent(encodedAssetPath).replace(
    /\.[a-zA-Z0-9]+$/,
    "",
  );
  if (decodedAssetPath !== publicId) {
    throw new Error("Media URL does not match the Cloudinary public ID.");
  }
  return url;
}

export function parseHashtags(caption: string | undefined): string[] {
  if (!caption) return [];
  const matches = caption.matchAll(/#([a-zA-Z0-9_]+)/g);
  return [
    ...new Set([...matches].map((match) => match[1].toLowerCase())),
  ].slice(0, 10);
}

export function buildThumbnailUrl(
  publicId: string,
  mediaType: "IMAGE" | "VIDEO",
): string {
  const resourceType = mediaType === "VIDEO" ? "video" : "image";
  const extension = mediaType === "VIDEO" ? "jpg" : undefined;
  const transformations =
    mediaType === "VIDEO"
      ? ["so_0", "f_jpg", "w_600", "q_auto"]
      : ["w_600", "f_auto", "q_auto"];
  return `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload/${transformations.join(",")}/${publicId}${extension ? `.${extension}` : ""}`;
}
