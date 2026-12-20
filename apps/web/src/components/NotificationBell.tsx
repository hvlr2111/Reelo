import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useNotifications, useUnreadCount } from "@/hooks/useNotifications";
import { NotificationItem } from "@/components/NotificationItem";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";

function Badge({ count }: { count: number }) {
  const previous = useRef(count);
  const reducedMotion = useReducedMotion();
  const [popped, setPopped] = useState(false);

  useEffect(() => {
    if (count > previous.current && !reducedMotion) {
      setPopped(true);
      const timer = window.setTimeout(() => setPopped(false), 350);
      previous.current = count;
      return () => window.clearTimeout(timer);
    }
    previous.current = count;
  }, [count, reducedMotion]);

  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex min-w-5 items-center justify-center rounded-full bg-brand-gradient px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm ${popped ? "motion-safe:animate-heart-pop" : ""}`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function NotificationBell({
  mobile = false,
  bottomNav = false,
}: {
  mobile?: boolean;
  bottomNav?: boolean;
}) {
  const unread = useUnreadCount();
  const location = useLocation();
  const count = unread.data?.count ?? 0;
  const [open, setOpen] = useState(false);
  const notifications = useNotifications(!mobile && open);
  const items = notifications.data?.pages[0]?.items.slice(0, 8) ?? [];
  const label = `Notifications, ${count} unread`;

  if (mobile) {
    return (
      <NavLink
        aria-label={label}
        aria-live="polite"
        className={({ isActive }) =>
          bottomNav
            ? `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-muted-foreground transition-colors ${
                isActive
                  ? "text-primary"
                  : "hover:bg-muted hover:text-foreground"
              }`
            : `relative flex size-10 items-center justify-center rounded-full transition-colors hover:bg-muted ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`
        }
        to="/notifications"
      >
        <span className="relative inline-flex">
          <Bell aria-hidden="true" className="size-5" />
          <span className="absolute -right-3 -top-2">
            <Badge count={count} />
          </span>
        </span>
        {bottomNav && <span className="sr-only">Notifications</span>}
        <span className="sr-only" aria-live="polite">
          {count > 0 ? `${count} unread notifications` : ""}
        </span>
      </NavLink>
    );
  }

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Button
          aria-label={label}
          aria-live="polite"
          aria-current={
            location.pathname === "/notifications" ? "page" : undefined
          }
          className={`h-12 w-full justify-start gap-3 rounded-xl px-3 text-sm ${
            location.pathname === "/notifications"
              ? "bg-accent font-semibold text-accent-foreground"
              : "text-muted-foreground"
          }`}
          variant="ghost"
        >
          <span className="relative inline-flex">
            <Bell aria-hidden="true" className="size-5" />
            <span className="absolute -right-3 -top-2">
              <Badge count={count} />
            </span>
          </span>
          <span className="flex-1 text-left">Notifications</span>
          <span className="sr-only" aria-live="polite">
            {count > 0 ? `${count} unread notifications` : ""}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(22rem,calc(100vw-2rem))] p-3"
        side="right"
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-bold">Notifications</h2>
          <Link
            className="text-sm font-semibold text-primary hover:underline"
            onClick={() => setOpen(false)}
            to="/notifications"
          >
            See all
          </Link>
        </div>
        <div className="max-h-[min(60vh,28rem)] space-y-1 overflow-y-auto">
          {notifications.isPending &&
            Array.from({ length: 4 }, (_, index) => (
              <div className="flex items-center gap-3 p-2" key={index}>
                <Skeleton className="size-10 rounded-full" />
                <Skeleton className="h-8 flex-1" />
              </div>
            ))}
          {notifications.isError && (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Couldn’t load notifications.{" "}
              <button
                className="font-semibold text-primary underline"
                onClick={() => void notifications.refetch()}
                type="button"
              >
                Retry
              </button>
            </div>
          )}
          {items.map((item) => (
            <NotificationItem compact item={item} key={item.id} />
          ))}
          {!notifications.isPending &&
            !notifications.isError &&
            items.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                You’re all caught up.
              </p>
            )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
