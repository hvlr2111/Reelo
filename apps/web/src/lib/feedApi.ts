import { z } from "zod";

const feedItemSchema = z.object({
  id: z.string(),
  mediaUrl: z.string().url(),
  thumbnailUrl: z.string().url().nullable(),
  mediaType: z.enum(["IMAGE", "VIDEO"]),
  width: z.number().nullable(),
  height: z.number().nullable(),
  duration: z.number().nullable(),
  caption: z.string().nullable(),
  createdAt: z.string(),
  author: z.object({
    id: z.string(),
    username: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  likesCount: z.number().int().nonnegative(),
  commentsCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
});

const feedPageSchema = z.object({
  items: z.array(feedItemSchema),
  nextCursor: z.string().nullable(),
});

export type FeedItem = z.infer<typeof feedItemSchema>;
export type FeedPage = z.infer<typeof feedPageSchema>;

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class FeedApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "FeedApiError";
  }
}

export async function getFeedPage(
  endpoint: string,
  cursor: string | null,
): Promise<FeedPage> {
  const params = new URLSearchParams({ limit: "10" });
  if (cursor) params.set("cursor", cursor);
  const response = await fetch(`${apiUrl}${endpoint}?${params}`, {
    credentials: "include",
  });
  const body: unknown = await response.json();

  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(body);
    throw new FeedApiError(
      error.success ? error.data.error : "Unable to load posts.",
      response.status,
    );
  }

  const parsed = feedPageSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The server returned an invalid feed response.");
  }
  return parsed.data;
}
