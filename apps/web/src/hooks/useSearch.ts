import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import {
  getSearchHashtags,
  getSearchSuggestions,
  getSearchUsers,
  getTrendingHashtags,
} from "@/lib/searchApi";

function hasSearchLength(query: string) {
  const normalized = query.trim().replace(/^[@#]/, "").trim();
  return normalized.length >= 2 && normalized.length <= 30;
}

export function useSearchSuggest(query: string) {
  return useQuery({
    queryKey: ["search-suggest", query],
    queryFn: ({ signal }) => getSearchSuggestions(query, signal),
    enabled: hasSearchLength(query),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useSearchUsers(query: string) {
  return useInfiniteQuery({
    queryKey: ["search-users", query],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      getSearchUsers(query, pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: hasSearchLength(query),
    staleTime: 30_000,
  });
}

export function useSearchHashtags(query: string) {
  return useInfiniteQuery({
    queryKey: ["search-hashtags", query],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      getSearchHashtags(query, pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: hasSearchLength(query),
    staleTime: 30_000,
  });
}

export function useTrendingHashtags() {
  return useQuery({
    queryKey: ["trending-hashtags"],
    queryFn: ({ signal }) => getTrendingHashtags(signal),
    staleTime: 5 * 60_000,
  });
}
