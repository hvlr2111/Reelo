import { z } from "zod";

const authorSchema = z.object({
  id: z.string(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
});

const commentSchema = z.object({
  id: z.string(),
  text: z.string(),
  createdAt: z.string(),
  author: authorSchema,
  isMine: z.boolean(),
});

const commentPageSchema = z.object({
  items: z.array(commentSchema),
  nextCursor: z.string().nullable(),
});

const likesPageSchema = z.object({
  items: z.array(authorSchema.extend({ isFollowing: z.boolean() })),
  nextCursor: z.string().nullable(),
});

const likeResultSchema = z.object({
  liked: z.boolean(),
  likesCount: z.number().int().nonnegative(),
});

export type PostComment = z.infer<typeof commentSchema>;
export type CommentsPage = z.infer<typeof commentPageSchema>;
export type LikedUser = z.infer<typeof likesPageSchema>["items"][number];
export type LikesPage = z.infer<typeof likesPageSchema>;

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class InteractionsApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "InteractionsApiError";
  }
}

async function requestJson<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const body: unknown = await response.json();

  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(body);
    throw new InteractionsApiError(
      error.success ? error.data.error : "Request failed.",
      response.status,
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The server returned an invalid response.");
  }
  return parsed.data;
}

function pageQuery(cursor: string | null): string {
  const params = new URLSearchParams({ limit: "20" });
  if (cursor) params.set("cursor", cursor);
  return `?${params}`;
}

export function getPostLikes(
  postId: string,
  cursor: string | null,
): Promise<LikesPage> {
  return requestJson(
    `/posts/${encodeURIComponent(postId)}/likes${pageQuery(cursor)}`,
    likesPageSchema,
  );
}

export function getPostComments(
  postId: string,
  cursor: string | null,
): Promise<CommentsPage> {
  return requestJson(
    `/posts/${encodeURIComponent(postId)}/comments${pageQuery(cursor)}`,
    commentPageSchema,
  );
}

export function setPostLiked(
  postId: string,
  liked: boolean,
): Promise<z.infer<typeof likeResultSchema>> {
  return requestJson(
    `/posts/${encodeURIComponent(postId)}/like`,
    likeResultSchema,
    { method: liked ? "POST" : "DELETE" },
  );
}

export function addPostComment(
  postId: string,
  text: string,
): Promise<PostComment> {
  return requestJson(
    `/posts/${encodeURIComponent(postId)}/comments`,
    commentSchema,
    { method: "POST", body: JSON.stringify({ text }) },
  );
}

export async function deletePostComment(commentId: string): Promise<void> {
  const response = await fetch(
    `${apiUrl}/comments/${encodeURIComponent(commentId)}`,
    { method: "DELETE", credentials: "include" },
  );
  if (response.status === 204) return;
  const body: unknown = await response.json();
  const error = z.object({ error: z.string() }).safeParse(body);
  throw new InteractionsApiError(
    error.success ? error.data.error : "Unable to delete comment.",
    response.status,
  );
}
