export function cldVideo(
  source: string | null | undefined,
): string | undefined {
  if (!source) return undefined;
  try {
    const url = new URL(source);
    if (
      url.hostname !== "res.cloudinary.com" ||
      !url.pathname.includes("/video/upload/")
    ) {
      return source;
    }

    const segments = url.pathname.split("/");
    const uploadIndex = segments.indexOf("upload");
    if (uploadIndex < 0) return source;
    while (segments[uploadIndex + 1]?.includes(",")) {
      segments.splice(uploadIndex + 1, 1);
    }
    segments.splice(uploadIndex + 1, 0, "f_auto,q_auto");
    url.pathname = segments.join("/");
    return url.toString();
  } catch {
    return source;
  }
}
