import { useEffect, useRef } from "react";
import { CirclePlay, ImagePlus } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserPosts } from "@/hooks/useUsers";
import type { UserProfile } from "@/lib/usersApi";
import { Link } from "react-router-dom";
import { cld } from "@/lib/cloudinary";

interface PostsGridProps {
  profile: UserProfile;
}

function PostsGridSkeleton() {
  return (
    <div
      aria-label="Loading posts"
      aria-busy="true"
      className="grid grid-cols-3 gap-1.5 sm:gap-3"
      role="status"
    >
      {Array.from({ length: 9 }, (_, index) => (
        <Skeleton
          className="aspect-square rounded-lg sm:rounded-xl"
          key={index}
        />
      ))}
    </div>
  );
}

export function PostsGrid({ profile }: PostsGridProps) {
  const {
    data,
    isPending,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useUserPosts(profile.username);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const posts = data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage || isFetchingNextPage) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void fetchNextPage();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  if (isPending) return <PostsGridSkeleton />;

  if (isError) {
    return (
      <div className="surface-card p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn’t load this gallery.
        </p>
        <Button
          className="mt-4"
          onClick={() => void refetch()}
          variant="outline"
        >
          Try again
        </Button>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="surface-card">
        <EmptyState
          action={
            profile.isSelf ? (
              <Button asChild>
                <Link to="/create">
                  <ImagePlus aria-hidden="true" />
                  Create your first post
                </Link>
              </Button>
            ) : undefined
          }
          description={
            profile.isSelf
              ? "Share a photo or short video and start filling your gallery."
              : "When they share a moment, you’ll find it here."
          }
          icon={ImagePlus}
          title="No posts yet"
        />
      </div>
    );
  }

  return (
    <section aria-label={`Posts by @${profile.username}`}>
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        {posts.map((post) => (
          <Link
            aria-label={`Open ${post.mediaType.toLowerCase()} post by @${profile.username}`}
            className="media-frame group relative block aspect-square bg-muted"
            key={post.id}
            to={`/p/${encodeURIComponent(post.id)}`}
          >
            <img
              alt={`Post by @${profile.username}`}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              height={600}
              loading="lazy"
              src={cld(post.thumbnailUrl ?? post.mediaUrl, { width: 600 })}
              width={600}
            />
            {post.mediaType === "VIDEO" && (
              <>
                <span className="absolute inset-0 flex items-center justify-center bg-black/5 text-white transition-colors group-hover:bg-black/15">
                  <CirclePlay
                    aria-hidden="true"
                    className="size-8 drop-shadow-md"
                  />
                </span>
                {post.duration != null && (
                  <span className="glass absolute bottom-1.5 right-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                    {`${Math.floor(post.duration / 60)}:${String(Math.floor(post.duration % 60)).padStart(2, "0")}`}
                  </span>
                )}
              </>
            )}
          </Link>
        ))}
      </div>
      <div aria-hidden="true" className="h-2" ref={sentinelRef} />
      {hasNextPage && (
        <Button
          className="mt-4 w-full"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
          variant="outline"
        >
          {isFetchingNextPage ? "Loading more posts…" : "Load more"}
        </Button>
      )}
    </section>
  );
}
