import { useInfiniteQuery } from "@tanstack/react-query";
import { getFeedPage } from "@/lib/feedApi";

export const feedQueryKey = ["feed"] as const;
export const exploreQueryKey = ["explore"] as const;
export const tagPostsQueryKey = (tag: string) =>
  ["tag-posts", tag.toLowerCase()] as const;

function usePostPages(
  queryKey: readonly unknown[],
  endpoint: string,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => getFeedPage(endpoint, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useFeed(enabled = true) {
  return usePostPages(feedQueryKey, "/feed", enabled);
}

export function useExplore(enabled = true) {
  return usePostPages(exploreQueryKey, "/explore", enabled);
}

export function useTagPosts(tag: string) {
  return usePostPages(
    tagPostsQueryKey(tag),
    `/tags/${encodeURIComponent(tag)}/posts`,
    Boolean(tag),
  );
}
