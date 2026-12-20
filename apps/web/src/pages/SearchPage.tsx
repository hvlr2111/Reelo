import { useEffect, useRef } from "react";
import { Hash, Search, Users } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { FollowButton } from "@/components/FollowButton";
import { GradientAvatar } from "@/components/GradientAvatar";
import { SearchBar } from "@/components/SearchBar";
import { Button } from "@/components/ui/button";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import {
  useSearchHashtags,
  useSearchUsers,
  useTrendingHashtags,
} from "@/hooks/useSearch";
import type { RecentSearch } from "@/hooks/useRecentSearches";
import type { SearchHashtag, SearchUser } from "@/lib/searchApi";

type SearchTab = "people" | "hashtags";

function isValidSearch(query: string) {
  const value = query.trim().replace(/^[@#]/, "").trim();
  return value.length >= 2 && value.length <= 30;
}

function SearchSkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div aria-label="Loading search results" className="space-y-3">
      {Array.from({ length: count }, (_, index) => (
        <div
          aria-hidden="true"
          className="surface-card flex items-center gap-3 p-4"
          key={index}
        >
          <div className="size-12 rounded-full bg-muted motion-safe:animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 rounded bg-muted motion-safe:animate-pulse" />
            <div className="h-3 w-2/3 rounded bg-muted motion-safe:animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

function PeopleResult({ user }: { user: SearchUser }) {
  return (
    <article className="surface-card flex items-center gap-3 p-3 sm:p-4">
      <Link
        aria-label={`View @${user.username}'s profile`}
        className="shrink-0 rounded-full"
        to={`/u/${encodeURIComponent(user.username)}`}
      >
        <GradientAvatar name={user.username} size="md" src={user.avatarUrl} />
      </Link>
      <Link
        className="min-w-0 flex-1"
        to={`/u/${encodeURIComponent(user.username)}`}
      >
        <p className="truncate font-semibold">@{user.username}</p>
        {user.bio && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {user.bio}
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {user.followersCount.toLocaleString()} followers
        </p>
      </Link>
      {!user.isSelf && <FollowButton size="sm" user={user} />}
    </article>
  );
}

function HashtagResult({ hashtag }: { hashtag: SearchHashtag }) {
  return (
    <Link
      className="surface-card flex items-center gap-3 p-4 transition-colors hover:border-primary/40"
      to={`/tag/${encodeURIComponent(hashtag.name)}`}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Hash aria-hidden="true" className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">#{hashtag.name}</span>
        <span className="text-sm text-muted-foreground">
          {hashtag.postsCount.toLocaleString()} posts
        </span>
      </span>
    </Link>
  );
}

function RecentSearchRow({
  search,
  onSelect,
  onRemove,
}: {
  search: RecentSearch;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const label =
    search.type === "hashtag"
      ? `#${search.value.replace(/^#/, "")}`
      : search.type === "user"
        ? `@${search.value.replace(/^@/, "")}`
        : search.value;
  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-muted">
      <button
        className="min-w-0 flex-1 truncate text-left text-sm"
        onClick={onSelect}
        type="button"
      >
        {label}
      </button>
      <button
        aria-label={`Remove ${label} from recent searches`}
        className="text-xs font-semibold text-primary hover:underline"
        onClick={onRemove}
        type="button"
      >
        Remove
      </button>
    </div>
  );
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const activeTab: SearchTab =
    searchParams.get("tab") === "hashtags" ? "hashtags" : "people";
  const input = urlQuery;
  const debouncedInput = useDebouncedValue(input, 300);
  const query = debouncedInput.trim();
  const validQuery = isValidSearch(query);
  const users = useSearchUsers(query);
  const hashtags = useSearchHashtags(query);
  const trending = useTrendingHashtags();
  const { searches, addSearch, removeSearch, clearSearches } =
    useRecentSearches();
  const navigate = useNavigate();
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = query ? `${query} | Search | Reelo` : "Search | Reelo";
    return () => {
      document.title = previousTitle;
    };
  }, [query]);

  const activeQuery = activeTab === "people" ? users : hashtags;
  const fetchNextPage = activeQuery.fetchNextPage;
  const hasNextPage = activeQuery.hasNextPage;
  const isFetchingNextPage = activeQuery.isFetchingNextPage;

  useEffect(() => {
    if (!hasNextPage || !sentinelRef.current) return;
    const sentinel = sentinelRef.current;
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  function setTab(tab: SearchTab) {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
  }

  function setInput(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("q", value);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  }

  function openRecent(search: RecentSearch) {
    addSearch(search);
    if (search.type === "user") {
      navigate(`/u/${encodeURIComponent(search.value)}`);
    } else if (search.type === "hashtag") {
      navigate(`/tag/${encodeURIComponent(search.value.replace(/^#/, ""))}`);
    } else {
      setInput(search.value);
    }
  }

  function submitSearch(value: string) {
    if (value.trim()) {
      addSearch({ type: "text", value: value.trim() });
    }
    setInput(value.trim());
  }

  const userItems = users.data?.pages.flatMap((page) => page.items) ?? [];
  const hashtagItems = hashtags.data?.pages.flatMap((page) => page.items) ?? [];
  const isPending =
    activeTab === "people" ? users.isPending : hashtags.isPending;
  const isError = activeTab === "people" ? users.isError : hashtags.isError;
  const refetch = activeTab === "people" ? users.refetch : hashtags.refetch;
  const resultCount =
    activeTab === "people" ? userItems.length : hashtagItems.length;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="mb-4 text-3xl font-bold tracking-tight">Search</h1>
        <SearchBar
          autoFocus
          onChange={setInput}
          onSubmit={submitSearch}
          page
          value={input}
        />
      </header>

      <div
        aria-label="Search result type"
        className="grid grid-cols-2 border-b border-border"
        role="tablist"
      >
        {(["people", "hashtags"] as const).map((tab) => (
          <button
            aria-selected={activeTab === tab}
            className={`relative py-3 text-sm font-semibold capitalize transition-colors ${
              activeTab === tab
                ? "text-primary after:absolute after:inset-x-5 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand-gradient"
                : "text-muted-foreground hover:text-foreground"
            }`}
            key={tab}
            onClick={() => setTab(tab)}
            role="tab"
            type="button"
          >
            {tab === "people" ? "People" : "Hashtags"}
          </button>
        ))}
      </div>

      {!query && (
        <div className="space-y-6">
          {trending.isPending ? (
            <SearchSkeletonRows count={4} />
          ) : trending.isError ? (
            <section className="surface-card p-4">
              <EmptyState
                description="Trending hashtags are unavailable right now."
                icon={Hash}
                title="Couldn’t load trends"
              />
              <div className="text-center">
                <Button
                  onClick={() => void trending.refetch()}
                  variant="outline"
                >
                  Retry
                </Button>
              </div>
            </section>
          ) : trending.data && trending.data.length > 0 ? (
            <section className="surface-card space-y-3 p-4">
              <h2 className="font-bold">Trending hashtags</h2>
              <div className="flex flex-wrap gap-2">
                {trending.data.map((tag) => (
                  <Link
                    className="rounded-full border border-border px-3 py-2 text-sm text-primary hover:bg-primary/10"
                    key={tag.name}
                    to={`/tag/${encodeURIComponent(tag.name)}`}
                  >
                    #{tag.name}
                  </Link>
                ))}
              </div>
            </section>
          ) : (
            <EmptyState
              description="Hashtags will appear here as people share posts."
              icon={Hash}
              title="No trending hashtags yet"
            />
          )}

          {searches.length > 0 && (
            <section className="surface-card space-y-2 p-3 sm:p-4">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-bold">Recent searches</h2>
                <button
                  className="text-sm font-semibold text-primary hover:underline"
                  onClick={clearSearches}
                  type="button"
                >
                  Clear all
                </button>
              </div>
              {searches.map((search, index) => (
                <RecentSearchRow
                  key={`${search.type}-${search.value}-${index}`}
                  onRemove={() => removeSearch(search)}
                  onSelect={() => openRecent(search)}
                  search={search}
                />
              ))}
            </section>
          )}
        </div>
      )}

      {query && !validQuery && (
        <EmptyState
          description="Search terms must contain 2 to 30 characters."
          icon={Search}
          title="Search term is too short or too long"
        />
      )}

      {validQuery && isPending && <SearchSkeletonRows />}

      {validQuery && isError && (
        <section className="surface-card p-4">
          <EmptyState
            description="Check your connection and try again."
            icon={Search}
            title="Couldn’t load search results"
          />
          <div className="text-center">
            <Button onClick={() => void refetch()} variant="outline">
              Retry
            </Button>
          </div>
        </section>
      )}

      {validQuery && !isPending && !isError && resultCount === 0 && (
        <EmptyState
          description={`Try another name or hashtag instead of “${query}”.`}
          icon={activeTab === "people" ? Users : Hash}
          title={`No ${activeTab === "people" ? "people" : "hashtags"} found`}
        />
      )}

      {validQuery && !isError && activeTab === "people" && (
        <section aria-label="People search results" className="space-y-3">
          {userItems.map((user) => (
            <PeopleResult key={user.id} user={user} />
          ))}
        </section>
      )}

      {validQuery && !isError && activeTab === "hashtags" && (
        <section aria-label="Hashtag search results" className="space-y-3">
          {hashtagItems.map((hashtag) => (
            <HashtagResult hashtag={hashtag} key={hashtag.name} />
          ))}
        </section>
      )}

      <div aria-hidden="true" ref={sentinelRef} />
      {validQuery && hasNextPage && (
        <div className="text-center">
          <Button
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            variant="outline"
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
