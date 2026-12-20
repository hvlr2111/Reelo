import { useState } from "react";
import { Link } from "react-router-dom";
import { useFollowToggle } from "@/hooks/useUsers";
import { useMarkNotificationsRead } from "@/hooks/useNotifications";
import type { NotificationItemData } from "@/lib/notificationsApi";
import { cld } from "@/lib/cloudinary";
import { Button } from "@/components/ui/button";
import { GradientAvatar } from "@/components/GradientAvatar";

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

function getNotificationHref(item: NotificationItemData) {
  if ((item.type === "LIKE" || item.type === "COMMENT") && item.post) {
    return `/p/${encodeURIComponent(item.post.id)}`;
  }
  return `/u/${encodeURIComponent(item.actor.username)}`;
}

function notificationVerb(type: NotificationItemData["type"]) {
  if (type === "LIKE") return "liked your post";
  if (type === "COMMENT") return "commented on your post";
  return "started following you";
}

export function NotificationItem({
  item,
  compact = false,
}: {
  item: NotificationItemData;
  compact?: boolean;
}) {
  const markRead = useMarkNotificationsRead();
  const follow = useFollowToggle();
  const [isFollowing, setIsFollowing] = useState(item.isFollowing);
  const href = getNotificationHref(item);

  function markAndNavigate() {
    if (!item.read) markRead.mutate([item.id]);
  }

  return (
    <article
      className={`flex items-center gap-3 rounded-xl transition-colors ${
        compact ? "px-2 py-2" : "px-3 py-3"
      } ${item.read ? "" : "bg-primary/5"}`}
    >
      <Link
        aria-label={`View @${item.actor.username}'s profile`}
        className="shrink-0 rounded-full"
        onClick={markAndNavigate}
        to={`/u/${encodeURIComponent(item.actor.username)}`}
      >
        <GradientAvatar
          name={item.actor.username}
          size={compact ? "sm" : "md"}
          src={cld(item.actor.avatarUrl, { width: compact ? 80 : 112 })}
        />
      </Link>
      <Link
        className="flex min-w-0 flex-1 items-center gap-2"
        onClick={markAndNavigate}
        to={href}
      >
        <span className="min-w-0 flex-1 text-sm leading-snug">
          <strong className="font-bold">@{item.actor.username}</strong>{" "}
          {notificationVerb(item.type)}
          <time
            className="mt-1 block text-xs text-muted-foreground"
            dateTime={item.createdAt}
            title={new Date(item.createdAt).toLocaleString()}
          >
            {relativeTime(item.createdAt)}
          </time>
        </span>
        {!item.read && (
          <span
            aria-label="Unread"
            className="size-2 shrink-0 rounded-full bg-primary"
          />
        )}
        {item.post?.thumbnailUrl && (
          <img
            alt=""
            className="size-12 shrink-0 rounded-lg object-cover"
            height={48}
            loading="lazy"
            src={cld(item.post.thumbnailUrl, { width: 96 })}
            width={48}
          />
        )}
      </Link>
      {!compact && item.type === "NEW_FOLLOWER" && item.actor.id !== "" && (
        <Button
          onClick={() =>
            follow.mutate(
              {
                id: item.actor.id,
                isFollowing,
              },
              {
                onSuccess: (result) => setIsFollowing(result.isFollowing),
              },
            )
          }
          disabled={follow.isPending}
          size="sm"
          variant={isFollowing ? "outline" : "default"}
        >
          {isFollowing ? "Following" : "Follow"}
        </Button>
      )}
    </article>
  );
}
