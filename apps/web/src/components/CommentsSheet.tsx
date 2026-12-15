import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { LoaderCircle, MessageCircle, Send, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import {
  useAddComment,
  useComments,
  useDeleteComment,
} from "@/hooks/useInteractions";
import type { PostComment } from "@/lib/interactionsApi";
import { cld } from "@/lib/cloudinary";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { GradientAvatar } from "@/components/GradientAvatar";
import { Skeleton } from "@/components/ui/skeleton";

function useMobileLayout() {
  const [mobile, setMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 639px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return mobile;
}

function relativeTime(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60_000),
  );
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1_440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10_080) return `${Math.floor(minutes / 1_440)}d`;
  return new Date(value).toLocaleDateString();
}

function CommentText({ text }: { text: string }) {
  return (
    <span className="break-words whitespace-pre-wrap">
      {text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g).map((part, index) =>
        /^#[a-zA-Z0-9_]+$/.test(part) ? (
          <Link
            className="font-medium text-primary hover:underline"
            key={index}
            to={`/tag/${encodeURIComponent(part.slice(1).toLowerCase())}`}
          >
            {part}
          </Link>
        ) : /^@[a-zA-Z0-9_]+$/.test(part) ? (
          <Link
            className="font-medium text-primary hover:underline"
            key={index}
            to={`/u/${encodeURIComponent(part.slice(1))}`}
          >
            {part}
          </Link>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </span>
  );
}

function CommentRow({
  comment,
  canModerate,
  onDelete,
  deleting,
}: {
  comment: PostComment;
  canModerate: boolean;
  onDelete: (comment: PostComment) => void;
  deleting: boolean;
}) {
  const sending = comment.id.startsWith("optimistic-");
  const canDelete = !sending && (comment.isMine || canModerate);
  return (
    <div className="group flex items-start gap-3">
      <Link
        aria-label={`View @${comment.author.username}'s profile`}
        className="mt-0.5 shrink-0 rounded-full"
        to={`/u/${encodeURIComponent(comment.author.username)}`}
      >
        <GradientAvatar
          name={comment.author.username}
          size="sm"
          src={cld(comment.author.avatarUrl, { width: 96 })}
        />
      </Link>
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <Link
            className="font-bold hover:underline"
            to={`/u/${encodeURIComponent(comment.author.username)}`}
          >
            @{comment.author.username}
          </Link>
          <CommentText text={comment.text} />
        </div>
        <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          {sending && (
            <LoaderCircle
              aria-label="Sending comment"
              className="size-3 animate-spin"
              role="status"
            />
          )}
          {sending ? (
            "Sending…"
          ) : (
            <time
              dateTime={comment.createdAt}
              title={new Date(comment.createdAt).toLocaleString()}
            >
              {relativeTime(comment.createdAt)}
            </time>
          )}
        </span>
      </div>
      {canDelete && (
        <Button
          aria-label={`Delete comment by @${comment.author.username}`}
          className="size-8 shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100"
          disabled={deleting}
          onClick={() => onDelete(comment)}
          size="icon"
          variant="ghost"
        >
          {deleting ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Trash2 aria-hidden="true" className="size-4" />
          )}
        </Button>
      )}
    </div>
  );
}

function CommentsContent({
  postId,
  commentsCount,
  isPostAuthor,
}: {
  postId: string;
  commentsCount: number;
  isPostAuthor: boolean;
}) {
  const { user } = useAuth();
  const query = useComments(postId);
  const addComment = useAddComment(postId);
  const deleteComment = useDeleteComment(postId);
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState<PostComment | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const comments = query.data?.pages.flatMap((page) => page.items) ?? [];
  const isPendingDelete = deleteComment.isPending;
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;

  useEffect(() => {
    const root = listRef.current;
    const target = sentinelRef.current;
    if (
      !root ||
      !target ||
      !hasNextPage ||
      !("IntersectionObserver" in window)
    ) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { root, rootMargin: "100px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  function submitComment() {
    const trimmed = text.trim();
    if (!trimmed || addComment.isPending) return;
    addComment.mutate(trimmed, {
      onSuccess: () => {
        setText("");
        requestAnimationFrame(() => {
          if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
          }
        });
      },
    });
  }

  function removeComment() {
    if (!confirming) return;
    deleteComment.mutate(confirming.id, {
      onSuccess: () => setConfirming(null),
    });
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          aria-label="Comments"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-1 py-2"
          ref={listRef}
          role="log"
        >
          {query.isPending &&
            Array.from({ length: 5 }, (_, index) => (
              <div className="flex gap-3" key={index}>
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <Skeleton className="mt-2 h-10 flex-1" />
              </div>
            ))}
          {query.isError && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Couldn’t load comments.{" "}
              <button
                className="font-semibold text-primary underline"
                onClick={() => void query.refetch()}
                type="button"
              >
                Try again
              </button>
            </div>
          )}
          {comments.map((comment) => (
            <CommentRow
              canModerate={isPostAuthor}
              comment={comment}
              deleting={isPendingDelete}
              key={comment.id}
              onDelete={setConfirming}
            />
          ))}
          {query.hasNextPage && (
            <div className="py-2 text-center">
              <Button
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
                size="sm"
                variant="ghost"
              >
                {query.isFetchingNextPage ? "Loading…" : "Load older comments"}
              </Button>
            </div>
          )}
          <div aria-hidden="true" ref={sentinelRef} />
          {!query.isPending && !query.isError && comments.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <MessageCircle className="size-8 text-muted-foreground" />
              <p className="font-semibold">No comments yet</p>
              <p className="text-sm text-muted-foreground">
                Start the conversation.
              </p>
            </div>
          )}
        </div>

        {user ? (
          <form
            className="mt-3 flex items-end gap-2 border-t border-border pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitComment();
            }}
          >
            <GradientAvatar
              name={user.username}
              size="sm"
              src={cld(user.avatarUrl, { width: 96 })}
            />
            <div className="min-w-0 flex-1">
              <Textarea
                aria-label="Write a comment"
                className="min-h-10 max-h-32 resize-none rounded-2xl px-3 py-2"
                maxLength={500}
                onChange={(event) => {
                  setText(event.target.value);
                  event.target.style.height = "auto";
                  event.target.style.height = `${Math.min(event.target.scrollHeight, 128)}px`;
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submitComment();
                  }
                }}
                placeholder="Add a comment…"
                value={text}
              />
              {text.length >= 450 && (
                <p className="mt-1 text-right text-xs text-muted-foreground">
                  {text.length}/500
                </p>
              )}
            </div>
            <Button
              aria-label="Post comment"
              className="shrink-0 rounded-full bg-brand-gradient text-white hover:opacity-90"
              disabled={!text.trim() || addComment.isPending}
              size="icon"
              type="submit"
            >
              {addComment.isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <Send aria-hidden="true" className="size-4" />
              )}
            </Button>
          </form>
        ) : (
          <div className="mt-3 flex items-center justify-between border-t border-border pt-4 text-sm">
            <span className="text-muted-foreground">Log in to comment</span>
            <Link
              className="font-semibold text-primary hover:underline"
              to="/login"
            >
              Log in
            </Link>
          </div>
        )}
      </div>

      <Dialog
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        open={confirming !== null}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this comment?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This comment will be permanently removed.
          </p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setConfirming(null)} variant="outline">
              Cancel
            </Button>
            <Button
              disabled={deleteComment.isPending}
              onClick={() => void removeComment()}
              variant="destructive"
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <span className="sr-only">{commentsCount} comments</span>
    </>
  );
}

export function CommentsPanel({
  postId,
  commentsCount,
  isPostAuthor = false,
}: {
  postId: string;
  commentsCount: number;
  isPostAuthor?: boolean;
}) {
  return (
    <section aria-label="Post comments" className="flex min-h-72 flex-col">
      <h2 className="mb-4 flex items-center gap-2 font-semibold">
        <MessageCircle aria-hidden="true" className="size-5" />
        Comments ({commentsCount})
      </h2>
      <CommentsContent
        commentsCount={commentsCount}
        isPostAuthor={isPostAuthor}
        postId={postId}
      />
    </section>
  );
}

export function CommentsSheet({
  postId,
  commentsCount,
  isPostAuthor = false,
  children,
}: {
  postId: string;
  commentsCount: number;
  isPostAuthor?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const mobile = useMobileLayout();
  return (
    <>
      <button
        aria-expanded={open}
        aria-label={`View comments, ${commentsCount} comments`}
        className="inline-flex items-center gap-2 rounded-md p-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        onClick={() => setOpen(true)}
        type="button"
      >
        {children}
      </button>
      {mobile ? (
        <Sheet onOpenChange={setOpen} open={open}>
          <SheetContent
            className="h-[85dvh] gap-3 rounded-t-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            side="bottom"
          >
            <SheetHeader>
              <SheetTitle>Comments ({commentsCount})</SheetTitle>
            </SheetHeader>
            {open && (
              <CommentsContent
                commentsCount={commentsCount}
                isPostAuthor={isPostAuthor}
                postId={postId}
              />
            )}
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog onOpenChange={setOpen} open={open}>
          <DialogContent className="flex h-[min(80dvh,700px)] flex-col gap-3">
            <DialogHeader>
              <DialogTitle>Comments ({commentsCount})</DialogTitle>
            </DialogHeader>
            {open && (
              <CommentsContent
                commentsCount={commentsCount}
                isPostAuthor={isPostAuthor}
                postId={postId}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
