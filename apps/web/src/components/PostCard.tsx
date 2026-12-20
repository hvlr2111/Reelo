import { memo, useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import {
  ArrowUpRight,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/useAuth";
import { useDeletePost } from "@/hooks/useUsers";
import { useLikeToggle } from "@/hooks/useInteractions";
import type { FeedItem } from "@/lib/feedApi";
import { cld } from "@/lib/cloudinary";
import { VideoPlayer } from "@/components/VideoPlayer";
import { LikeButton } from "@/components/LikeButton";
import { CommentsSheet } from "@/components/CommentsSheet";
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
import { GradientAvatar } from "@/components/GradientAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function relativeTime(date: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "now";
  const units: [number, string][] = [
    [31_536_000, "y"],
    [2_592_000, "mo"],
    [604_800, "w"],
    [86_400, "d"],
    [3_600, "h"],
    [60, "m"],
  ];
  const [length, unit] = units.find(([length]) => seconds >= length) ?? [
    60,
    "m",
  ];
  return `${Math.floor(seconds / length)}${unit}`;
}

function Caption({
  text,
  username,
}: {
  text: string | null;
  username: string;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const parts = text.split(/(#[a-zA-Z0-9_]+)/g);

  return (
    <div>
      <p
        className={`break-words text-sm leading-relaxed ${expanded ? "whitespace-pre-wrap" : "line-clamp-2"}`}
      >
        <Link
          className="mr-1 font-bold hover:underline"
          to={`/u/${encodeURIComponent(username)}`}
        >
          @{username}
        </Link>
        {parts.map((part, index) =>
          /^#[a-zA-Z0-9_]+$/.test(part) ? (
            <Link
              className="font-semibold text-accent-foreground hover:underline"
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
      {text.length > 120 && (
        <button
          className="mt-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          onClick={() => setExpanded((current) => !current)}
          type="button"
        >
          {expanded ? "less" : "more"}
        </button>
      )}
    </div>
  );
}

function PostMedia({
  post,
  onDoubleTapLike,
}: {
  post: FeedItem;
  onDoubleTapLike: () => void;
}) {
  const navigate = useNavigate();
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [showLikeBurst, setShowLikeBurst] = useState(false);
  useEffect(
    () => () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    },
    [],
  );
  if (post.mediaType === "VIDEO") {
    return (
      <VideoPlayer
        duration={post.duration}
        height={post.height}
        postId={post.id}
        poster={post.thumbnailUrl}
        src={post.mediaUrl}
        width={post.width}
        onDoubleTap={onDoubleTapLike}
      />
    );
  }

  const mediaRatio =
    post.width && post.height && post.height > 0
      ? post.width / post.height
      : 4 / 5;
  const aspectRatio = Math.min(1.91, Math.max(4 / 5, mediaRatio));
  const thumbnail = cld(post.mediaUrl, { width: 960 });

  function handleImageClick(event: MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      onDoubleTapLike();
      setShowLikeBurst(true);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = window.setTimeout(
        () => setShowLikeBurst(false),
        750,
      );
      return;
    }

    lastTapRef.current = now;
    tapTimerRef.current = window.setTimeout(() => {
      lastTapRef.current = 0;
      navigate(`/p/${encodeURIComponent(post.id)}`);
    }, 280);
  }

  return (
    <div
      aria-label={`Open post by @${post.author.username}`}
      className="media-frame relative block cursor-pointer bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={handleImageClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate(`/p/${encodeURIComponent(post.id)}`);
        }
      }}
      role="link"
      style={{ aspectRatio: String(aspectRatio) }}
      tabIndex={0}
    >
      {!loaded && thumbnail && (
        <Skeleton className="shimmer absolute inset-0 size-full rounded-none" />
      )}
      {thumbnail && (
        <img
          alt={`Post by @${post.author.username}`}
          className="size-full object-cover"
          height={post.height ?? 1200}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          src={thumbnail}
          width={post.width ?? 960}
        />
      )}
      {showLikeBurst && (
        <Heart
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 z-10 size-24 -translate-x-1/2 -translate-y-1/2 motion-safe:animate-heart-pop fill-white text-white drop-shadow-lg"
        />
      )}
    </div>
  );
}

export const PostCard = memo(function PostCard({ post }: { post: FeedItem }) {
  const { user } = useAuth();
  const removePost = useDeletePost();
  const likeMutation = useLikeToggle(post);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isAuthor = user?.id === post.author.id;
  const likeOnDoubleTap = () => {
    if (!post.likedByMe && !likeMutation.isPending) {
      likeMutation.mutate(true);
    }
  };

  async function copyPostLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/p/${encodeURIComponent(post.id)}`,
      );
      toast.success("Link copied.");
    } catch {
      toast.error("Unable to copy the post link.");
    }
  }

  async function deletePost() {
    try {
      await removePost.mutateAsync(post.id);
      setConfirmDelete(false);
      toast.success("Post deleted.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete this post.",
      );
    }
  }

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
            <Tooltip>
              <TooltipTrigger asChild>
                <time
                  className="cursor-default text-xs text-muted-foreground"
                  dateTime={post.createdAt}
                >
                  {relativeTime(post.createdAt)}
                </time>
              </TooltipTrigger>
              <TooltipContent>
                {new Date(post.createdAt).toLocaleString()}
              </TooltipContent>
            </Tooltip>
            {post.mediaType === "VIDEO" && (
              <Link
                aria-label="Open post"
                className="ml-2 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                to={`/p/${encodeURIComponent(post.id)}`}
              >
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button aria-label="Post options" size="icon" variant="ghost">
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void copyPostLink()}>
                Copy link
              </DropdownMenuItem>
              {isAuthor && (
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setConfirmDelete(true)}
                >
                  Delete post
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <PostMedia onDoubleTapLike={likeOnDoubleTap} post={post} />
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center gap-4 text-muted-foreground">
            <LikeButton mutation={likeMutation} post={post} />
            <CommentsSheet
              commentsCount={post.commentsCount}
              isPostAuthor={isAuthor}
              postId={post.id}
            >
              <MessageCircle aria-hidden="true" className="size-5" />
              <span>{post.commentsCount}</span>
            </CommentsSheet>
            <Button
              aria-label="Share post"
              className="ml-auto"
              onClick={() => void copyPostLink()}
              size="icon"
              variant="ghost"
            >
              <Share2 aria-hidden="true" className="size-5" />
            </Button>
          </div>
          {post.caption && (
            <Caption text={post.caption} username={post.author.username} />
          )}
          {post.commentsCount > 0 && (
            <CommentsSheet
              commentsCount={post.commentsCount}
              isPostAuthor={isAuthor}
              postId={post.id}
            >
              <span className="p-0 text-xs hover:bg-transparent">
                View all {post.commentsCount} comments
              </span>
            </CommentsSheet>
          )}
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
              onClick={() => void deletePost()}
              variant="destructive"
            >
              {removePost.isPending ? "Deleting…" : "Delete post"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
});
