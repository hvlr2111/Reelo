import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Heart, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { GradientAvatar } from "@/components/GradientAvatar";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/useAuth";
import { useDeletePost, usePost } from "@/hooks/useUsers";
import { cld } from "@/lib/cloudinary";
import { VideoPlayer } from "@/components/VideoPlayer";
import { UsersApiError } from "@/lib/usersApi";
import { LikeButton } from "@/components/LikeButton";
import { CommentsPanel } from "@/components/CommentsSheet";
import { useLikeToggle } from "@/hooks/useInteractions";

function PostSkeleton() {
  return (
    <article aria-busy="true" aria-label="Loading post" className="space-y-4">
      <div className="surface-card flex items-center gap-3 p-4">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-4 w-32" />
      </div>
      <Skeleton className="media-frame aspect-[4/5] w-full" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </article>
  );
}

function formatRelativeTime(date: string): string {
  const seconds = Math.round((new Date(date).getTime() - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, unitSeconds] of units) {
    if (Math.abs(seconds) >= unitSeconds) {
      return formatter.format(Math.round(seconds / unitSeconds), unit);
    }
  }
  return "just now";
}

function Caption({ text }: { text: string | null }) {
  if (!text) return null;
  const parts = text.split(/(#[a-zA-Z0-9_]+)/g);

  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {parts.map((part, index) =>
        part.startsWith("#") ? (
          <Link
            className="font-semibold text-primary hover:underline"
            key={index}
            to={`/tag/${encodeURIComponent(part.slice(1).toLowerCase())}`}
          >
            {part}
          </Link>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </p>
  );
}

export function PostPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const query = usePost(id);
  const removePost = useDeletePost();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showLikeBurst, setShowLikeBurst] = useState(false);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTouchTapRef = useRef(0);
  const post = query.data;
  const likeMutation = useLikeToggle(
    post ?? { id, likedByMe: false, likesCount: 0 },
  );

  useEffect(
    () => () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    },
    [],
  );

  if (query.isPending) return <PostSkeleton />;
  if (
    query.isError &&
    query.error instanceof UsersApiError &&
    query.error.status === 404
  ) {
    return (
      <div className="surface-card">
        <EmptyState
          description="This post may have been removed or the link may be incorrect."
          icon={Heart}
          title="Post not found"
        />
        <div className="pb-6 text-center">
          <Button onClick={() => navigate(-1)} variant="outline">
            <ArrowLeft aria-hidden="true" />
            Go back
          </Button>
        </div>
      </div>
    );
  }
  if (query.isError || !post) {
    return (
      <div className="surface-card">
        <EmptyState
          description="We couldn’t load this post. Please try again."
          icon={Heart}
          title="Something went wrong"
        />
        <div className="pb-6 text-center">
          <Button onClick={() => void query.refetch()} variant="outline">
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const isAuthor = user?.id === post.author.id;
  const formattedDate = formatRelativeTime(post.createdAt);
  const mediaUrl = cld(post.mediaUrl, { width: 1100 });
  const likeOnDoubleTap = () => {
    if (!post.likedByMe && !likeMutation.isPending) {
      likeMutation.mutate(true);
    }
    setShowLikeBurst(true);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(
      () => setShowLikeBurst(false),
      750,
    );
  };

  const handleDelete = async () => {
    try {
      await removePost.mutateAsync(post.id);
      toast.success("Post deleted.");
      navigate(`/u/${encodeURIComponent(post.author.username)}`, {
        replace: true,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete this post.",
      );
    }
  };

  return (
    <>
      <article className="surface-card overflow-hidden">
        <header className="flex items-center gap-3 p-4 sm:p-5">
          <Link
            aria-label={`View @${post.author.username}'s profile`}
            className="rounded-full"
            to={`/u/${encodeURIComponent(post.author.username)}`}
          >
            <GradientAvatar
              name={post.author.username}
              size="sm"
              src={cld(post.author.avatarUrl, { width: 96 })}
            />
          </Link>
          <div className="min-w-0 flex-1">
            <Link
              className="block truncate text-sm font-bold hover:underline"
              to={`/u/${encodeURIComponent(post.author.username)}`}
            >
              @{post.author.username}
            </Link>
            <time
              className="text-xs text-muted-foreground"
              dateTime={post.createdAt}
            >
              {formattedDate}
            </time>
          </div>
          {isAuthor && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button aria-label="Post options" size="icon" variant="ghost">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setConfirmDelete(true)}
                >
                  Delete post
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>
        {post.mediaType === "VIDEO" ? (
          <VideoPlayer
            duration={post.duration ?? null}
            height={post.height ?? null}
            postId={post.id}
            poster={post.thumbnailUrl}
            priority
            src={post.mediaUrl}
            width={post.width ?? null}
            onDoubleTap={likeOnDoubleTap}
          />
        ) : (
          <div className="media-frame relative aspect-[4/5] rounded-none border-x-0 bg-black/5 ring-0 dark:bg-black/30">
            <img
              alt={`Post by @${post.author.username}`}
              className="size-full object-contain"
              height={post.height ?? 1200}
              loading="lazy"
              onDoubleClick={likeOnDoubleTap}
              onPointerUp={(event) => {
                if (event.pointerType !== "touch") return;
                const now = Date.now();
                if (now - lastTouchTapRef.current < 280) {
                  lastTouchTapRef.current = 0;
                  likeOnDoubleTap();
                } else {
                  lastTouchTapRef.current = now;
                }
              }}
              src={mediaUrl}
              width={post.width ?? 960}
            />
            {showLikeBurst && (
              <Heart
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 z-10 size-24 -translate-x-1/2 -translate-y-1/2 motion-safe:animate-heart-pop fill-white text-white drop-shadow-lg"
              />
            )}
          </div>
        )}
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center gap-5 border-b border-border pb-3 text-muted-foreground">
            <LikeButton mutation={likeMutation} post={post} />
            <span
              aria-label={`${post.commentsCount} comments`}
              className="inline-flex items-center gap-2 text-sm"
            >
              <span className="sr-only">Comments</span>
              {post.commentsCount}
            </span>
          </div>
          <Caption text={post.caption} />
        </div>
        <div className="border-t border-border p-4 sm:p-5">
          <CommentsPanel
            commentsCount={post.commentsCount}
            isPostAuthor={isAuthor}
            postId={post.id}
          />
        </div>
      </article>

      <Dialog onOpenChange={setConfirmDelete} open={confirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
            <DialogDescription>
              This also removes the uploaded media. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={() => setConfirmDelete(false)} variant="outline">
              Cancel
            </Button>
            <Button
              disabled={removePost.isPending}
              onClick={() => void handleDelete()}
              variant="destructive"
            >
              {removePost.isPending ? "Deleting…" : "Delete post"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
