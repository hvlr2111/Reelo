import { useState } from "react";
import { Link } from "react-router-dom";
import { FollowButton } from "@/components/FollowButton";
import { GradientAvatar } from "@/components/GradientAvatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useFollowers, useFollowing } from "@/hooks/useUsers";

interface RelationshipDialogProps {
  username: string;
  kind: "followers" | "following";
  count: number;
}

export function RelationshipDialog({
  username,
  kind,
  count,
}: RelationshipDialogProps) {
  const [open, setOpen] = useState(false);
  const followers = useFollowers(username, open && kind === "followers");
  const following = useFollowing(username, open && kind === "following");
  const query = kind === "followers" ? followers : following;
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const title = kind === "followers" ? "Followers" : "Following";

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger asChild>
        <Button
          aria-label={`${count} ${title.toLowerCase()}`}
          className="h-auto flex-col gap-0 px-3 py-1"
          variant="ghost"
        >
          <span className="text-base font-bold tabular-nums text-foreground">
            {count.toLocaleString()}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {title}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[min(80svh,36rem)] flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {kind === "followers"
              ? `People following @${username}.`
              : `Creators @${username} follows.`}
          </DialogDescription>
        </DialogHeader>
        <div
          aria-busy={query.isPending || query.isFetchingNextPage}
          className="min-h-24 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1"
        >
          {query.isPending &&
            Array.from({ length: 4 }, (_, index) => (
              <div className="flex items-center gap-3 p-2" key={index}>
                <Skeleton className="size-10 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-9 w-20 rounded-full" />
              </div>
            ))}
          {query.isError && (
            <div className="p-4 text-center text-sm text-muted-foreground">
              <p>Unable to load {title.toLowerCase()}.</p>
              <Button
                className="mt-3"
                onClick={() => void query.refetch()}
                size="sm"
                variant="outline"
              >
                Try again
              </Button>
            </div>
          )}
          {items.map((user) => (
            <div
              className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/70"
              key={user.id}
            >
              <Link
                aria-label={`View @${user.username}'s profile`}
                className="rounded-full"
                onClick={() => setOpen(false)}
                to={`/u/${encodeURIComponent(user.username)}`}
              >
                <GradientAvatar
                  name={user.username}
                  size="sm"
                  src={user.avatarUrl}
                />
              </Link>
              <Link
                className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground hover:underline"
                onClick={() => setOpen(false)}
                to={`/u/${encodeURIComponent(user.username)}`}
              >
                @{user.username}
              </Link>
              <FollowButton size="sm" user={user} />
            </div>
          ))}
          {!query.isPending && !query.isError && items.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              No {title.toLowerCase()} yet.
            </p>
          )}
          {query.hasNextPage && (
            <Button
              className="w-full"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
              variant="outline"
            >
              {query.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface UserRelationshipDialogProps {
  username: string;
  count: number;
}

export function FollowersDialog(props: UserRelationshipDialogProps) {
  return <RelationshipDialog {...props} kind="followers" />;
}

export function FollowingDialog(props: UserRelationshipDialogProps) {
  return <RelationshipDialog {...props} kind="following" />;
}
