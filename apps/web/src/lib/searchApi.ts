import { z } from "zod";

const userSearchItemSchema = z.object({
  id: z.string(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
  bio: z.string().nullable(),
  followersCount: z.number().int().nonnegative(),
  isFollowing: z.boolean(),
  isSelf: z.boolean(),
});

const hashtagSearchItemSchema = z.object({
  name: z.string(),
  postsCount: z.number().int().nonnegative(),
});

const searchPageSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  });

const suggestSchema = z.object({
  users: z.array(userSearchItemSchema),
  hashtags: z.array(hashtagSearchItemSchema),
});

const trendingSchema = z.object({ items: z.array(hashtagSearchItemSchema) });
const errorSchema = z.object({ error: z.string() });

export type SearchUser = z.infer<typeof userSearchItemSchema>;
export type SearchHashtag = z.infer<typeof hashtagSearchItemSchema>;
export type SearchPage<T> = { items: T[]; nextCursor: string | null };
export type SearchSuggestions = z.infer<typeof suggestSchema>;

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

async function requestSearch<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    credentials: "include",
    signal,
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const parsedError = errorSchema.safeParse(body);
    throw new Error(
      parsedError.success ? parsedError.data.error : "Search request failed.",
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The server returned invalid search results.");
  }
  return parsed.data;
}

function queryString(q: string, limit: number, cursor: string | null) {
  const params = new URLSearchParams({ q, limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  return params.toString();
}

export function getSearchSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<SearchSuggestions> {
  return requestSearch(
    `/search/suggest?${new URLSearchParams({ q })}`,
    suggestSchema,
    signal,
  );
}

export function getSearchUsers(
  q: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<SearchPage<SearchUser>> {
  return requestSearch(
    `/search/users?${queryString(q, 10, cursor)}`,
    searchPageSchema(userSearchItemSchema),
    signal,
  );
}

export function getSearchHashtags(
  q: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<SearchPage<SearchHashtag>> {
  return requestSearch(
    `/search/hashtags?${queryString(q, 10, cursor)}`,
    searchPageSchema(hashtagSearchItemSchema),
    signal,
  );
}

export function getTrendingHashtags(
  signal?: AbortSignal,
): Promise<SearchHashtag[]> {
  return requestSearch(
    "/search/trending-hashtags",
    trendingSchema,
    signal,
  ).then((response) => response.items);
}
