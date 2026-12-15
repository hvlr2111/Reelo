import { memo, useState } from "react";
import {
  ArrowUpRight,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/useAuth";
import { useDeletePost } from "@/hooks/useUsers";
import type { FeedItem } from "@/lib/feedApi";
import { cld } from "@/lib/cloudinary";
import { VideoPlayer } from "@/components/VideoPlayer";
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

function PostMedia({ post }: { post: FeedItem }) {
  const [loaded, setLoaded] = useState(false);
  if (post.mediaType === "VIDEO") {
    return (
      <VideoPlayer
        duration={post.duration}
        height={post.height}
        postId={post.id}
        poster={post.thumbnailUrl}
        src={post.mediaUrl}
        width={post.width}
      />
    );
  }

  const mediaRatio =
    post.width && post.height && post.height > 0
      ? post.width / post.height
      : 4 / 5;
  const aspectRatio = Math.min(1.91, Math.max(4 / 5, mediaRatio));
  const thumbnail = cld(post.mediaUrl, { width: 960 });

  return (
    <Link
      aria-label={`Open post by @${post.author.username}`}
      className="media-frame relative block bg-muted"
      style={{ aspectRatio: String(aspectRatio) }}
      to={`/p/${encodeURIComponent(post.id)}`}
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
    </Link>
  );
}

export const PostCard = memo(function PostCard({ post }: { post: FeedItem }) {
  const { user } = useAuth();
  const removePost = useDeletePost();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isAuthor = user?.id === post.author.id;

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
        <PostMedia post={post} />
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center gap-4 text-muted-foreground">
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    aria-label={`Like post, ${post.likesCount} likes`}
                    disabled
                    size="sm"
                    variant="ghost"
                  >
                    <Heart
                      aria-hidden="true"
                      className="size-5 active:animate-heart-pop"
                    />
                    <span>{post.likesCount}</span>
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Coming soon</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    aria-label={`View comments, ${post.commentsCount} comments`}
                    disabled
                    size="sm"
                    variant="ghost"
                  >
                    <MessageCircle aria-hidden="true" className="size-5" />
                    <span>{post.commentsCount}</span>
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Coming soon</TooltipContent>
            </Tooltip>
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
