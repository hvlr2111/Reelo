import { z } from "zod";

const userProfileSchema = z.object({
  id: z.string(),
  username: z.string(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string(),
  postsCount: z.number().int().nonnegative(),
  followersCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative(),
  isFollowing: z.boolean(),
  isSelf: z.boolean(),
});

const userListItemSchema = z.object({
  id: z.string(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
  isFollowing: z.boolean(),
});

const userListPageSchema = z.object({
  items: z.array(userListItemSchema),
  nextCursor: z.string().nullable(),
});

const suggestionsSchema = z.object({
  items: z.array(userListItemSchema),
});

const postSchema = z.object({
  id: z.string(),
  mediaUrl: z.string().url(),
  thumbnailUrl: z.string().url().nullable(),
  mediaType: z.enum(["IMAGE", "VIDEO"]),
  duration: z.number().nullable().optional(),
  likesCount: z.number().int().nonnegative(),
  commentsCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
});

const postPageSchema = z.object({
  items: z.array(postSchema),
  nextCursor: z.string().nullable(),
});

const updatedUserSchema = z.object({
  user: z.object({
    id: z.string(),
    username: z.string(),
    bio: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    createdAt: z.string(),
  }),
});

const followResponseSchema = z.object({
  isFollowing: z.boolean(),
  followersCount: z.number().int().nonnegative(),
});

const postDetailSchema = z.object({
  id: z.string(),
  mediaUrl: z.string().url(),
  thumbnailUrl: z.string().url().nullable(),
  mediaType: z.enum(["IMAGE", "VIDEO"]),
  caption: z.string().nullable(),
  createdAt: z.string(),
  author: z.object({
    id: z.string(),
    username: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  width: z.number().nullable().optional(),
  height: z.number().nullable().optional(),
  duration: z.number().nullable().optional(),
  likesCount: z.number().int().nonnegative(),
  commentsCount: z.number().int().nonnegative(),
  hashtags: z.array(z.string()),
  likedByMe: z.boolean(),
});

const errorSchema = z.object({ error: z.string() });

export type UserProfile = z.infer<typeof userProfileSchema>;
export type UserListItem = z.infer<typeof userListItemSchema>;
export type UserListPage = z.infer<typeof userListPageSchema>;
export type UserPost = z.infer<typeof postSchema>;
export type UserPostPage = z.infer<typeof postPageSchema>;
export type FollowResponse = z.infer<typeof followResponseSchema>;
export type UpdatedUser = z.infer<typeof updatedUserSchema>["user"];
export type PostDetail = z.infer<typeof postDetailSchema>;

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class UsersApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "UsersApiError";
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
    const parsedError = errorSchema.safeParse(body);
    throw new UsersApiError(
      parsedError.success ? parsedError.data.error : "Request failed.",
      response.status,
    );
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The server returned an invalid response.");
  }
  return parsed.data;
}

function pageQuery(cursor: string | null, limit: number): string {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  return `?${params.toString()}`;
}

export function getProfile(username: string): Promise<UserProfile> {
  return requestJson(
    `/users/${encodeURIComponent(username)}`,
    userProfileSchema,
  );
}

export function getUserPosts(
  username: string,
  cursor: string | null,
): Promise<UserPostPage> {
  return requestJson(
    `/users/${encodeURIComponent(username)}/posts${pageQuery(cursor, 12)}`,
    postPageSchema,
  );
}

export function getFollowers(
  username: string,
  cursor: string | null,
): Promise<UserListPage> {
  return requestJson(
    `/users/${encodeURIComponent(username)}/followers${pageQuery(cursor, 20)}`,
    userListPageSchema,
  );
}

export function getFollowing(
  username: string,
  cursor: string | null,
): Promise<UserListPage> {
  return requestJson(
    `/users/${encodeURIComponent(username)}/following${pageQuery(cursor, 20)}`,
    userListPageSchema,
  );
}

export function getSuggestions(): Promise<{
  items: UserListItem[];
}> {
  return requestJson("/users/suggestions", suggestionsSchema);
}

export function setFollow(
  userId: string,
  isFollowing: boolean,
): Promise<FollowResponse> {
  return requestJson(
    `/users/${encodeURIComponent(userId)}/follow`,
    followResponseSchema,
    { method: isFollowing ? "POST" : "DELETE" },
  );
}

export function updateProfile(input: {
  username: string;
  bio: string;
}): Promise<UpdatedUser> {
  return requestJson("/users/me", updatedUserSchema, {
    method: "PATCH",
    body: JSON.stringify(input),
  }).then((response) => response.user);
}

export async function createPost(input: {
  mediaUrl: string;
  publicId: string;
  mediaType: "IMAGE" | "VIDEO";
  width: number;
  height: number;
  duration?: number;
  caption: string;
}): Promise<PostDetail> {
  return requestJson("/posts", z.object({ post: postDetailSchema }), {
    method: "POST",
    body: JSON.stringify(input),
  }).then((response) => response.post);
}

export function getPost(id: string): Promise<PostDetail> {
  return requestJson(
    `/posts/${encodeURIComponent(id)}`,
    z.object({ post: postDetailSchema }),
  ).then((response) => response.post);
}

export async function deletePost(id: string): Promise<void> {
  await requestJson(
    `/posts/${encodeURIComponent(id)}`,
    z.object({ message: z.string() }),
    { method: "DELETE" },
  );
}

export type AvatarUpdateInput =
  { avatarUrl: string; publicId: string } | { remove: true };

export function updateAvatar(input: AvatarUpdateInput): Promise<UpdatedUser> {
  return requestJson("/users/me/avatar", updatedUserSchema, {
    method: "PATCH",
    body: JSON.stringify(input),
  }).then((response) => response.user);
}
