import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { useSocket } from "@/context/useSocket";
import {
  notificationsQueryKey,
  prependNotification,
  removeNotification,
  unreadCountQueryKey,
} from "@/hooks/useNotifications";
import { useUnreadCount } from "@/hooks/useNotifications";
import type { NotificationPage } from "@/lib/notificationsApi";

const notificationEventSchema = z.object({
  id: z.string(),
  type: z.enum(["FOLLOW", "NEW_FOLLOWER", "LIKE", "COMMENT"]),
  read: z.boolean(),
  createdAt: z.string(),
  actor: z.object({
    id: z.string(),
    username: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  post: z
    .object({ id: z.string(), thumbnailUrl: z.string().nullable() })
    .nullable(),
  isFollowing: z.boolean().optional().default(false),
});

function updatePostInteractionCount(
  queryClient: ReturnType<typeof useQueryClient>,
  postId: string,
  key: "likesCount" | "commentsCount",
) {
  for (const prefix of [
    ["feed"],
    ["explore"],
    ["tag-posts"],
    ["user-posts"],
    ["post"],
  ] as const) {
    queryClient.setQueriesData<unknown>(
      { queryKey: prefix },
      (data: unknown) => {
        if (typeof data !== "object" || data === null) return data;
        const update = (post: Record<string, unknown>) => ({
          ...post,
          [key]:
            typeof post[key] === "number"
              ? (post[key] as number) + 1
              : post[key],
        });
        if ("id" in data && data.id === postId) {
          return update(data as Record<string, unknown>);
        }
        if (!("pages" in data) || !Array.isArray(data.pages)) return data;
        return {
          ...data,
          pages: data.pages.map((page: unknown) => {
            if (
              typeof page !== "object" ||
              page === null ||
              !("items" in page) ||
              !Array.isArray(page.items)
            ) {
              return page;
            }
            return {
              ...page,
              items: page.items.map((post: unknown) =>
                typeof post === "object" &&
                post !== null &&
                "id" in post &&
                post.id === postId
                  ? update(post as Record<string, unknown>)
                  : post,
              ),
            };
          }),
        };
      },
    );
  }
}

function getNotificationPath(
  notification: z.infer<typeof notificationEventSchema>,
): string {
  if (
    (notification.type === "LIKE" || notification.type === "COMMENT") &&
    notification.post
  ) {
    return `/p/${encodeURIComponent(notification.post.id)}`;
  }
  return `/u/${encodeURIComponent(notification.actor.username)}`;
}

export function useNotificationSocket() {
  const socket = useSocket();
  const queryClient = useQueryClient();
  const unreadQuery = useUnreadCount();
  const location = useLocation();
  const navigate = useNavigate();
  const pathRef = useRef(location.pathname);
  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    if (!socket) return;

    const refetchLatest = () => {
      void queryClient.invalidateQueries({ queryKey: unreadCountQueryKey });
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey });
    };

    const onNewNotification = (payload: unknown) => {
      const parsed = notificationEventSchema.safeParse(payload);
      if (!parsed.success) return;
      const notification = parsed.data;
      const cached = queryClient.getQueryData<InfiniteData<NotificationPage>>(
        notificationsQueryKey,
      );
      const alreadyCached = cached?.pages.some((page) =>
        page.items.some((item) => item.id === notification.id),
      );
      if (cached) {
        prependNotification(queryClient, notification);
      }
      if (!alreadyCached && !notification.read) {
        queryClient.setQueryData<{ count: number }>(
          unreadCountQueryKey,
          (previous) => ({ count: (previous?.count ?? 0) + 1 }),
        );
      }

      if (
        !alreadyCached &&
        notification.post &&
        (notification.type === "LIKE" || notification.type === "COMMENT")
      ) {
        updatePostInteractionCount(
          queryClient,
          notification.post.id,
          notification.type === "LIKE" ? "likesCount" : "commentsCount",
        );
      }

      if (pathRef.current === "/notifications") return;
      const message =
        notification.type === "LIKE"
          ? `@${notification.actor.username} liked your post`
          : notification.type === "COMMENT"
            ? `@${notification.actor.username} commented on your post`
            : `@${notification.actor.username} started following you`;
      toast(message, {
        action: {
          label: "View",
          onClick: () => navigate(getNotificationPath(notification)),
        },
      });
    };

    const onUnreadCount = (payload: unknown) => {
      const parsed = z
        .object({ count: z.number().int().nonnegative() })
        .safeParse(payload);
      if (parsed.success) {
        queryClient.setQueryData(unreadCountQueryKey, parsed.data);
      }
    };

    const onRemoved = (payload: unknown) => {
      const parsed = z.object({ id: z.string() }).safeParse(payload);
      if (!parsed.success) return;
      const previous = queryClient.getQueryData<InfiniteData<NotificationPage>>(
        notificationsQueryKey,
      );
      const notification = previous?.pages
        .flatMap((page) => page.items)
        .find((item) => item.id === parsed.data.id);
      if (notification && !notification.read) {
        queryClient.setQueryData<{ count: number }>(
          unreadCountQueryKey,
          (count) => ({ count: Math.max(0, (count?.count ?? 0) - 1) }),
        );
      }
      removeNotification(queryClient, parsed.data.id);
    };

    socket.on("connect", refetchLatest);
    socket.on("notification:new", onNewNotification);
    socket.on("notification:unread-count", onUnreadCount);
    socket.on("notification:removed", onRemoved);
    if (socket.connected) refetchLatest();

    return () => {
      socket.off("connect", refetchLatest);
      socket.off("notification:new", onNewNotification);
      socket.off("notification:unread-count", onUnreadCount);
      socket.off("notification:removed", onRemoved);
    };
  }, [navigate, queryClient, socket]);

  const titleRef = useRef(document.title);
  useEffect(() => {
    const originalTitle = titleRef.current;
    const count = unreadQuery.data?.count ?? 0;
    document.title = count > 0 ? `(${count}) Reelo` : "Reelo";
    return () => {
      document.title = originalTitle;
    };
  }, [unreadQuery.data?.count]);
}
