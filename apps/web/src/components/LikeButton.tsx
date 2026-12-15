import { useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/useAuth";
import { useFollowToggle } from "@/hooks/useUsers";
import {
  postLikesQueryKey,
  useLikeToggle,
  usePostLikes,
} from "@/hooks/useInteractions";
import type { InteractablePost } from "@/hooks/useInteractions";
import { cld } from "@/lib/cloudinary";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GradientAvatar } from "@/components/GradientAvatar";
import { Skeleton } from "@/components/ui/skeleton";

function LikesDialog({
  postId,
  open,
  onOpenChange,
}: {
  postId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const query = usePostLikes(postId, open);
  const follow = useFollowToggle();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const users = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[80dvh] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Likes</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60dvh] space-y-3 overflow-y-auto">
          {query.isPending &&
            Array.from({ length: 5 }, (_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <Skeleton className="size-10 rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          {query.isError && (
            <div className="py-5 text-center text-sm text-muted-foreground">
              Unable to load likes.{" "}
              <button
                className="font-semibold text-primary underline"
                onClick={() => void query.refetch()}
                type="button"
              >
                Try again
              </button>
            </div>
          )}
          {users.map((likedUser) => (
            <div className="flex items-center gap-3" key={likedUser.id}>
              <Link
                aria-label={`View @${likedUser.username}'s profile`}
                className="rounded-full"
                onClick={() => onOpenChange(false)}
                to={`/u/${encodeURIComponent(likedUser.username)}`}
              >
                <GradientAvatar
                  name={likedUser.username}
                  size="sm"
                  src={cld(likedUser.avatarUrl, { width: 96 })}
                />
              </Link>
              <Link
                className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline"
                onClick={() => onOpenChange(false)}
                to={`/u/${encodeURIComponent(likedUser.username)}`}
              >
                @{likedUser.username}
              </Link>
              {user && user.id !== likedUser.id && (
                <Button
                  disabled={follow.isPending}
                  onClick={() =>
                    follow.mutate(
                      {
                        id: likedUser.id,
                        isFollowing: likedUser.isFollowing,
                      },
                      {
                        onSuccess: () =>
                          void queryClient.invalidateQueries({
                            queryKey: postLikesQueryKey(postId),
                          }),
                      },
                    )
                  }
                  size="sm"
                  variant={likedUser.isFollowing ? "outline" : "default"}
                >
                  {likedUser.isFollowing ? "Following" : "Follow"}
                </Button>
              )}
            </div>
          ))}
          {query.hasNextPage && (
            <Button
              className="w-full"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
              variant="ghost"
            >
              {query.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          )}
          {!query.isPending && !query.isError && users.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No likes yet.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LikeButton({
  post,
  mutation,
}: {
  post: InteractablePost;
  mutation: ReturnType<typeof useLikeToggle>;
}) {
  const [likesOpen, setLikesOpen] = useState(false);

  return (
    <>
      <div className="inline-flex items-center gap-0.5">
        <Button
          aria-label={post.likedByMe ? "Unlike" : "Like"}
          aria-pressed={post.likedByMe}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(!post.likedByMe)}
          size="icon"
          variant="ghost"
        >
          <Heart
            aria-hidden="true"
            className={`size-5 transition-colors ${post.likedByMe ? "fill-rose-500 text-rose-500 motion-safe:animate-heart-pop" : ""}`}
          />
        </Button>
        <button
          aria-label={`${post.likesCount} likes`}
          className="rounded px-1 text-sm tabular-nums hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setLikesOpen(true)}
          type="button"
        >
          <span aria-live="polite" aria-atomic="true">
            {post.likesCount}
          </span>
        </button>
      </div>
      <LikesDialog
        onOpenChange={setLikesOpen}
        open={likesOpen}
        postId={post.id}
      />
    </>
  );
}
