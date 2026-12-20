import { useCallback, useEffect, useState } from "react";

export type RecentSearch = {
  type: "user" | "hashtag" | "text";
  value: string;
};

const storageKey = "reelo-recent-searches";
const recentSearchListeners = new Set<() => void>();

function readRecentSearches(): RecentSearch[] {
  try {
    const value = window.localStorage.getItem(storageKey);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentSearch =>
          typeof item === "object" &&
          item !== null &&
          "type" in item &&
          (item.type === "user" ||
            item.type === "hashtag" ||
            item.type === "text") &&
          "value" in item &&
          typeof item.value === "string",
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

function writeRecentSearches(items: RecentSearch[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items.slice(0, 8)));
  } catch {
    return;
  }
  recentSearchListeners.forEach((listener) => listener());
}

export function useRecentSearches() {
  const [searches, setSearches] = useState<RecentSearch[]>(readRecentSearches);

  useEffect(() => {
    const update = () => setSearches(readRecentSearches());
    recentSearchListeners.add(update);
    window.addEventListener("storage", update);
    return () => {
      recentSearchListeners.delete(update);
      window.removeEventListener("storage", update);
    };
  }, []);

  const addSearch = useCallback((search: RecentSearch) => {
    const normalized = search.value.trim();
    if (!normalized) return;
    const items = readRecentSearches().filter(
      (item) => item.type !== search.type || item.value !== normalized,
    );
    writeRecentSearches([{ ...search, value: normalized }, ...items]);
  }, []);

  const removeSearch = useCallback((search: RecentSearch) => {
    writeRecentSearches(
      readRecentSearches().filter(
        (item) => item.type !== search.type || item.value !== search.value,
      ),
    );
  }, []);

  const clearSearches = useCallback(() => writeRecentSearches([]), []);

  return { searches, addSearch, removeSearch, clearSearches };
}
