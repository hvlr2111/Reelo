import { useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Camera, LoaderCircle, RefreshCw, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { PostCard } from "@/components/PostCard";
import { PostCardSkeleton } from "@/components/PostCardSkeleton";
import { SuggestedUsers } from "@/components/SuggestedUsers";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/useAuth";
import {
  exploreQueryKey,
  feedQueryKey,
  useExplore,
  useFeed,
  useTagPosts,
} from "@/hooks/useFeed";
import { useProfile } from "@/hooks/useUsers";
import { useQueryClient } from "@tanstack/react-query";
import type { FeedPage } from "@/lib/feedApi";

type FeedQuery = ReturnType<typeof useFeed>;

function FeedLoading() {
  return (
    <div
      aria-label="Loading posts"
      aria-live="polite"
      className="space-y-5"
      role="status"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <PostCardSkeleton key={index} />
      ))}
    </div>
  );
}

function FeedTimeline({
  query,
  empty,
  errorContent,
  beforePosts,
}: {
  query: FeedQuery;
  empty: ReactNode;
  errorContent?: ReactNode;
  beforePosts?: ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const posts = query.data?.pages.flatMap((page: FeedPage) => page.items) ?? [];

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  if (query.isPending) return <FeedLoading />;
  if (query.isError && !query.data) {
    if (errorContent) return <>{errorContent}</>;
    return (
      <div className="surface-card p-5">
        <EmptyState
          description="We couldn’t load posts right now. Please try again."
          icon={Search}
          title="Something went wrong"
        />
        <div className="text-center">
          <Button onClick={() => void query.refetch()} variant="outline">
            Try again
          </Button>
        </div>
      </div>
    );
  }
  if (posts.length === 0) return <>{empty}</>;

  return (
    <div className="space-y-5">
      {beforePosts}
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      <div aria-hidden="true" className="h-px" ref={sentinel} />
      {isFetchingNextPage && (
        <div
          aria-label="Loading more posts"
          className="flex justify-center py-3"
          role="status"
        >
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        </div>
      )}
      {hasNextPage ? (
        <div className="flex justify-center">
          <Button
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            variant="outline"
          >
            Load more
          </Button>
        </div>
      ) : (
        <p className="py-3 text-center text-sm text-muted-foreground">
          You’re all caught up.
        </p>
      )}
    </div>
  );
}

function FollowingTimeline({
  query,
  followingCount,
  onExplore,
}: {
  query: FeedQuery;
  followingCount: number;
  onExplore: () => void;
}) {
  const suggested = followingCount < 3 ? <SuggestedUsers /> : undefined;

  return (
    <FeedTimeline
      beforePosts={suggested}
      empty={
        <div className="space-y-4">
          <div className="surface-card">
            <EmptyState
              description="Follow a few creators and their newest moments will show up here."
              icon={Camera}
              title="Your feed is empty"
            />
            <div className="pb-6 text-center">
              <Button onClick={onExplore}>Explore posts</Button>
            </div>
          </div>
          {suggested}
        </div>
      }
      query={query}
    />
  );
}

function ExploreTimeline({ query }: { query: FeedQuery }) {
  return (
    <FeedTimeline
      empty={
        <div className="surface-card">
          <EmptyState
            description="New moments from the community will appear here."
            icon={Search}
            title="Nothing to explore yet"
          />
        </div>
      }
      query={query}
    />
  );
}

export function HomePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const profile = useProfile(user?.username ?? "");
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "explore" ? "explore" : "following";
  const followingQuery = useFeed(tab === "following");
  const exploreQuery = useExplore(tab === "explore");

  useEffect(() => {
    document.title = "Home | Reelo";
  }, []);

  function changeTab(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value === "following") next.delete("tab");
    else next.set("tab", value);
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="mx-auto w-full max-w-xl space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Home</h1>
        <Button
          className="hidden lg:inline-flex"
          onClick={() => {
            const queryKey = tab === "explore" ? exploreQueryKey : feedQueryKey;
            void queryClient.invalidateQueries({ queryKey });
          }}
          size="sm"
          variant="outline"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          New posts
        </Button>
      </header>
      <Tabs onValueChange={changeTab} value={tab}>
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-none border-b border-border bg-transparent p-0">
          <TabsTrigger
            className="relative h-11 rounded-none bg-transparent text-muted-foreground shadow-none after:absolute after:inset-x-5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-gradient after:opacity-0 data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:opacity-100"
            value="following"
          >
            Following
          </TabsTrigger>
          <TabsTrigger
            className="relative h-11 rounded-none bg-transparent text-muted-foreground shadow-none after:absolute after:inset-x-5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-gradient after:opacity-0 data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:opacity-100"
            value="explore"
          >
            Explore
          </TabsTrigger>
        </TabsList>
        <TabsContent className="mt-5" value="following">
          <FollowingTimeline
            query={followingQuery}
            followingCount={profile.data?.followingCount ?? 0}
            onExplore={() => changeTab("explore")}
          />
        </TabsContent>
        <TabsContent className="mt-5" value="explore">
          <ExploreTimeline query={exploreQuery} />
        </TabsContent>
      </Tabs>
    </section>
  );
}

export function TagPage() {
  const { tag = "" } = useParams();
  const normalizedTag = tag.toLowerCase();
  const query = useTagPosts(normalizedTag);

  useEffect(() => {
    document.title = `#${normalizedTag} | Reelo`;
  }, [normalizedTag]);

  return (
    <section className="mx-auto w-full max-w-xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">#{normalizedTag}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Posts tagged #{normalizedTag}
        </p>
      </header>
      <FeedTimeline
        errorContent={
          <div className="surface-card">
            <EmptyState
              description="We couldn’t load posts for this hashtag. Please try again."
              icon={Search}
              title="Unable to load hashtag"
            />
            <div className="pb-6 text-center">
              <Button onClick={() => void query.refetch()} variant="outline">
                Try again
              </Button>
            </div>
          </div>
        }
        empty={
          <div className="surface-card">
            <EmptyState
              description={`There aren’t any posts tagged #${normalizedTag} yet.`}
              icon={Search}
              title="No posts yet"
            />
          </div>
        }
        query={query}
      />
      <p className="text-center text-sm text-muted-foreground">
        <Link className="hover:underline" to="/">
          Back to Home
        </Link>
      </p>
    </section>
  );
}
