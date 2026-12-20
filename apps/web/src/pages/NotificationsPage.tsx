import { useEffect, useRef } from "react";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { NotificationItem } from "@/components/NotificationItem";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMarkNotificationsRead,
  useNotifications,
} from "@/hooks/useNotifications";

export function NotificationsPage() {
  const query = useNotifications();
  const markRead = useMarkNotificationsRead();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const unread = items.filter((item) => !item.read);
  const earlier = items.filter((item) => item.read);
  const unreadIdsKey = unread.map((item) => item.id).join("|");
  const { fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = query;
  const { mutate: markNotificationsRead, isPending: isMarkingRead } = markRead;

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

  useEffect(() => {
    if (!unreadIdsKey) return;
    const timer = window.setTimeout(
      () => markNotificationsRead(unreadIdsKey.split("|")),
      2_000,
    );
    return () => window.clearTimeout(timer);
  }, [markNotificationsRead, unreadIdsKey]);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Likes, comments, and new followers.
          </p>
        </div>
        <Button
          disabled={unread.length === 0 || isMarkingRead}
          onClick={() => markNotificationsRead()}
          size="sm"
          variant="outline"
        >
          Mark all as read
        </Button>
      </header>

      {query.isPending &&
        Array.from({ length: 5 }, (_, index) => (
          <div
            aria-hidden="true"
            className="surface-card flex items-center gap-3 p-4"
            key={index}
          >
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="h-10 flex-1" />
          </div>
        ))}

      {query.isError && (
        <section className="surface-card">
          <EmptyState
            description="Check your connection and try again."
            icon={Bell}
            title="Couldn’t load notifications"
          />
          <div className="px-6 pb-6 text-center">
            <Button onClick={() => void refetch()} variant="outline">
              Retry
            </Button>
          </div>
        </section>
      )}

      {!query.isPending && !query.isError && items.length === 0 && (
        <section className="surface-card">
          <EmptyState
            description="When someone interacts with your posts, you’ll see it here."
            icon={Bell}
            title="You’re all caught up"
          />
        </section>
      )}

      {unread.length > 0 && (
        <section aria-label="New notifications" className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-primary">New</h2>
          <div className="surface-card space-y-1 p-2 sm:p-3">
            {unread.map((item) => (
              <NotificationItem item={item} key={item.id} />
            ))}
          </div>
        </section>
      )}

      {earlier.length > 0 && (
        <section aria-label="Earlier notifications" className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-muted-foreground">
            Earlier
          </h2>
          <div className="surface-card space-y-1 p-2 sm:p-3">
            {earlier.map((item) => (
              <NotificationItem item={item} key={item.id} />
            ))}
          </div>
        </section>
      )}

      <div aria-hidden="true" ref={sentinelRef} />
      {hasNextPage && (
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
      {isFetchingNextPage && (
        <div aria-label="Loading more notifications" className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}
    </div>
  );
}
