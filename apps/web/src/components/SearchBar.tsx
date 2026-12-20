import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { LoaderCircle, Search, X } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { GradientAvatar } from "@/components/GradientAvatar";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { useSearchSuggest, useTrendingHashtags } from "@/hooks/useSearch";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { RecentSearch } from "@/hooks/useRecentSearches";
import type { SearchHashtag, SearchUser } from "@/lib/searchApi";

type SearchOption =
  | { id: string; type: "user"; user: SearchUser }
  | { id: string; type: "hashtag"; hashtag: SearchHashtag }
  | { id: string; type: "recent"; recent: RecentSearch }
  | { id: string; type: "all"; query: string };

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const term = query.trim().replace(/^[@#]/, "").toLowerCase();
  const index = text.toLowerCase().indexOf(term);
  if (!term || index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-primary/15 text-primary">
        {text.slice(index, index + term.length)}
      </mark>
      {text.slice(index + term.length)}
    </>
  );
}

function hashtagPath(name: string) {
  return `/tag/${encodeURIComponent(name)}`;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  autoFocus = false,
  page = false,
}: {
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  autoFocus?: boolean;
  page?: boolean;
}) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [internalValue, setInternalValue] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputValue = value ?? internalValue;
  const trimmedValue = inputValue.trim();
  const normalizedQuery = trimmedValue.replace(/^[@#]/, "").trim();
  const validSuggestQuery =
    normalizedQuery.length >= 2 && normalizedQuery.length <= 30;
  const debouncedValue = useDebouncedValue(trimmedValue, 300);
  const isDebouncing = trimmedValue !== debouncedValue;
  const suggestions = useSearchSuggest(debouncedValue);
  const trending = useTrendingHashtags();
  const { searches, addSearch, removeSearch, clearSearches } =
    useRecentSearches();
  const users =
    isDebouncing || suggestions.isPlaceholderData
      ? []
      : (suggestions.data?.users.slice(0, 5) ?? []);
  const hashtags =
    isDebouncing || suggestions.isPlaceholderData
      ? []
      : (suggestions.data?.hashtags.slice(0, 5) ?? []);
  const recentOptions = searches.map((recent, index): SearchOption => ({
    id: `recent-${recent.type}-${recent.value}-${index}`,
    type: "recent",
    recent,
  }));
  const userOptions = users.map((user): SearchOption => ({
    id: `user-${user.id}`,
    type: "user",
    user,
  }));
  const hashtagOptions = hashtags.map((hashtag): SearchOption => ({
    id: `hashtag-${hashtag.name}`,
    type: "hashtag",
    hashtag,
  }));
  const trendingOptions = (trending.data ?? [])
    .slice(0, 5)
    .map((hashtag): SearchOption => ({
      id: `trending-${hashtag.name}`,
      type: "hashtag",
      hashtag,
    }));
  const options = useMemo(() => {
    if (trimmedValue.length < 2) {
      return [...recentOptions, ...trendingOptions];
    }
    return [
      ...userOptions,
      ...hashtagOptions,
      { id: "search-all", type: "all", query: trimmedValue } as const,
    ];
  }, [
    hashtagOptions,
    recentOptions,
    trimmedValue,
    trendingOptions,
    userOptions,
  ]);
  const activeOption = options[activeIndex];
  const listboxId = "reelo-search-options";
  const loading = isDebouncing || suggestions.isFetching || trending.isFetching;
  const hasResults = users.length > 0 || hashtags.length > 0;

  function setInputValue(nextValue: string) {
    if (onChange) onChange(nextValue);
    else setInternalValue(nextValue);
    setActiveIndex(-1);
  }

  function goToAll(query: string) {
    const normalized = query.trim();
    if (!normalized) return;
    addSearch({ type: "text", value: normalized });
    setOpen(false);
    if (onSubmit) onSubmit(normalized);
    else navigate(`/search?q=${encodeURIComponent(normalized)}`);
  }

  function selectOption(option: SearchOption) {
    setOpen(false);
    if (option.type === "user") {
      addSearch({ type: "user", value: option.user.username });
      navigate(`/u/${encodeURIComponent(option.user.username)}`);
    } else if (option.type === "hashtag") {
      addSearch({ type: "hashtag", value: option.hashtag.name });
      navigate(hashtagPath(option.hashtag.name));
    } else if (option.type === "recent") {
      if (option.recent.type === "user") {
        navigate(`/u/${encodeURIComponent(option.recent.value)}`);
      } else if (option.recent.type === "hashtag") {
        navigate(hashtagPath(option.recent.value.replace(/^#/, "")));
      } else {
        setInputValue(option.recent.value);
        goToAll(option.recent.value);
      }
    } else {
      goToAll(option.query);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && open && options.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % options.length);
    } else if (event.key === "ArrowUp" && open && options.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (open && activeOption) selectOption(activeOption);
      else goToAll(inputValue);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  useEffect(() => {
    if (!autoFocus) return;
    inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <div className="relative w-full" ref={rootRef}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          goToAll(inputValue);
        }}
      >
        <label className="sr-only" htmlFor="reelo-search-input">
          Search people and hashtags
        </label>
        <div className="glass flex h-12 items-center gap-3 rounded-full px-4 focus-within:ring-2 focus-within:ring-primary/50">
          <Search
            aria-hidden="true"
            className="size-5 shrink-0 text-muted-foreground"
          />
          <input
            ref={inputRef}
            id="reelo-search-input"
            aria-activedescendant={
              open && activeOption ? activeOption.id : undefined
            }
            aria-controls={listboxId}
            aria-expanded={open}
            aria-haspopup="listbox"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            onChange={(event) => setInputValue(event.target.value)}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder="Search people and hashtags"
            role="combobox"
            value={inputValue}
          />
          {loading && (
            <LoaderCircle
              aria-label="Searching"
              className="size-4 shrink-0 text-primary motion-safe:animate-spin"
            />
          )}
          {inputValue && (
            <button
              aria-label="Clear search"
              className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => {
                setInputValue("");
                inputRef.current?.focus();
                setOpen(true);
              }}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      </form>

      {open && (
        <div
          className={`glass absolute left-0 right-0 z-50 mt-2 max-h-[min(70vh,34rem)] overflow-y-auto rounded-2xl p-2 shadow-xl ${
            page ? "w-full" : "min-w-[min(22rem,calc(100vw-2rem))]"
          }`}
        >
          <div
            aria-label="Search suggestions"
            className="space-y-3"
            id={listboxId}
            role="listbox"
          >
            {trimmedValue.length < 2 ? (
              <>
                {searches.length > 0 && (
                  <section role="group" aria-label="Recent searches">
                    <div className="flex items-center justify-between px-3 py-2">
                      <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        Recent
                      </h2>
                      <button
                        className="text-xs font-semibold text-primary hover:underline"
                        onClick={clearSearches}
                        type="button"
                      >
                        Clear all
                      </button>
                    </div>
                    {recentOptions.map((option, index) => {
                      if (option.type !== "recent") return null;
                      return (
                        <div
                          aria-selected={activeIndex === index}
                          className="flex items-center rounded-xl hover:bg-muted"
                          id={option.id}
                          key={option.id}
                          onClick={() => selectOption(option)}
                          onMouseEnter={() => setActiveIndex(index)}
                          role="option"
                        >
                          <button
                            className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm"
                            type="button"
                          >
                            {option.recent.type === "hashtag"
                              ? `#${option.recent.value.replace(/^#/, "")}`
                              : option.recent.type === "user"
                                ? `@${option.recent.value.replace(/^@/, "")}`
                                : option.recent.value}
                          </button>
                          <button
                            aria-label={`Remove ${option.recent.value} from recent searches`}
                            className="rounded-full p-2 text-muted-foreground hover:text-foreground"
                            onClick={(event) => {
                              event.stopPropagation();
                              removeSearch(option.recent);
                            }}
                            type="button"
                          >
                            <X aria-hidden="true" className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </section>
                )}
                {trendingOptions.length > 0 && (
                  <section role="group" aria-label="Trending hashtags">
                    <h2 className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Trending
                    </h2>
                    <div className="flex flex-wrap gap-2 px-2 pb-2">
                      {trendingOptions.map((option, index) => {
                        if (option.type !== "hashtag") return null;
                        const active =
                          activeIndex === recentOptions.length + index;
                        return (
                          <button
                            aria-selected={active}
                            className={`rounded-full border border-border px-3 py-1.5 text-sm ${
                              active
                                ? "border-primary bg-primary/10 text-primary"
                                : "hover:border-primary/50"
                            }`}
                            id={option.id}
                            key={option.id}
                            onClick={() => selectOption(option)}
                            onMouseEnter={() =>
                              setActiveIndex(recentOptions.length + index)
                            }
                            role="option"
                            type="button"
                          >
                            #{option.hashtag.name}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
                {searches.length === 0 && trendingOptions.length === 0 && (
                  <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                    Start typing to find people and hashtags.
                  </p>
                )}
              </>
            ) : !validSuggestQuery ? (
              <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                Search terms need 2 to 30 characters.
              </p>
            ) : (
              <>
                {isDebouncing ||
                suggestions.isPending ||
                suggestions.isPlaceholderData ? (
                  <div
                    aria-label="Loading search results"
                    className="space-y-3 p-3"
                  >
                    {Array.from({ length: 4 }, (_, index) => (
                      <div className="flex items-center gap-3" key={index}>
                        <div className="size-10 rounded-full bg-muted motion-safe:animate-pulse" />
                        <div className="h-4 flex-1 rounded bg-muted motion-safe:animate-pulse" />
                      </div>
                    ))}
                  </div>
                ) : suggestions.isError ? (
                  <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                    Search is unavailable. Try again.
                  </p>
                ) : (
                  <>
                    {users.length > 0 && (
                      <section role="group" aria-label="People">
                        <h2 className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          People
                        </h2>
                        {userOptions.map((option, index) => {
                          if (option.type !== "user") return null;
                          const active = activeIndex === index;
                          return (
                            <div
                              aria-selected={active}
                              className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                                active ? "bg-muted" : ""
                              }`}
                              id={option.id}
                              key={option.id}
                              onClick={() => selectOption(option)}
                              onMouseEnter={() => setActiveIndex(index)}
                              role="option"
                            >
                              <GradientAvatar
                                name={option.user.username}
                                size="sm"
                                src={option.user.avatarUrl}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold">
                                  @
                                  <HighlightMatch
                                    query={trimmedValue}
                                    text={option.user.username}
                                  />
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {option.user.bio || "Reelo creator"}
                                  {" · "}
                                  {option.user.followersCount.toLocaleString()}{" "}
                                  followers
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </section>
                    )}
                    {hashtags.length > 0 && (
                      <section role="group" aria-label="Hashtags">
                        <h2 className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          Hashtags
                        </h2>
                        {hashtagOptions.map((option, index) => {
                          if (option.type !== "hashtag") return null;
                          const optionIndex = userOptions.length + index;
                          const active = activeIndex === optionIndex;
                          return (
                            <div
                              aria-selected={active}
                              className={`flex items-center justify-between rounded-xl px-3 py-2 ${
                                active ? "bg-muted" : ""
                              }`}
                              id={option.id}
                              key={option.id}
                              onClick={() => selectOption(option)}
                              onMouseEnter={() => setActiveIndex(optionIndex)}
                              role="option"
                            >
                              <span className="font-semibold text-primary">
                                #
                                <HighlightMatch
                                  query={trimmedValue}
                                  text={option.hashtag.name}
                                />
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {option.hashtag.postsCount} posts
                              </span>
                            </div>
                          );
                        })}
                      </section>
                    )}
                    {!hasResults && (
                      <EmptyState
                        description={`No people or hashtags match “${trimmedValue}”.`}
                        icon={Search}
                        title={`No results for “${trimmedValue}”`}
                      />
                    )}
                  </>
                )}
                {!isDebouncing &&
                  !suggestions.isPlaceholderData &&
                  validSuggestQuery && (
                    <button
                      aria-selected={activeIndex === options.length - 1}
                      className={`w-full rounded-xl px-3 py-3 text-left text-sm font-semibold ${
                        activeIndex === options.length - 1
                          ? "bg-muted"
                          : "hover:bg-muted"
                      }`}
                      id="search-all"
                      onClick={() => goToAll(trimmedValue)}
                      onMouseEnter={() => setActiveIndex(options.length - 1)}
                      role="option"
                      type="button"
                    >
                      See all results for “{trimmedValue}”
                    </button>
                  )}
              </>
            )}
          </div>
        </div>
      )}
      {!page && (
        <span className="sr-only" aria-live="polite">
          {loading ? "Searching" : ""}
        </span>
      )}
    </div>
  );
}
