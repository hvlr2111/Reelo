import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { InfiniteData, QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getNotifications,
  getUnreadCount,
  markNotificationsRead,
} from "@/lib/notificationsApi";
import type {
  NotificationItemData,
  NotificationPage,
} from "@/lib/notificationsApi";

export const notificationsQueryKey = ["notifications"] as const;
export const unreadCountQueryKey = ["notifications", "unread-count"] as const;

export function useNotifications(enabled = true) {
  return useInfiniteQuery({
    queryKey: notificationsQueryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => getNotifications(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
    staleTime: 30_000,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: unreadCountQueryKey,
    queryFn: getUnreadCount,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });
}

function updatePages(
  data: InfiniteData<NotificationPage> | undefined,
  update: (items: NotificationItemData[]) => NotificationItemData[],
): InfiniteData<NotificationPage> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page, index) => ({
      ...page,
      items: index === 0 ? update(page.items) : page.items,
    })),
  };
}

export function prependNotification(
  queryClient: ReturnType<typeof useQueryClient>,
  notification: NotificationItemData,
) {
  queryClient.setQueryData<InfiniteData<NotificationPage>>(
    notificationsQueryKey,
    (data) =>
      updatePages(data, (items) => [
        notification,
        ...items.filter((item) => item.id !== notification.id),
      ]),
  );
}

export function removeNotification(
  queryClient: ReturnType<typeof useQueryClient>,
  notificationId: string,
) {
  queryClient.setQueryData<InfiniteData<NotificationPage>>(
    notificationsQueryKey,
    (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              items: page.items.filter((item) => item.id !== notificationId),
            })),
          }
        : data,
  );
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  type Context = {
    notifications: InfiniteData<NotificationPage> | undefined;
    unreadCount: { count: number } | undefined;
  };

  return useMutation({
    mutationFn: (ids?: string[]) => markNotificationsRead(ids),
    onMutate: async (ids): Promise<Context> => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: notificationsQueryKey }),
        queryClient.cancelQueries({ queryKey: unreadCountQueryKey }),
      ]);
      const notifications = queryClient.getQueryData<
        InfiniteData<NotificationPage>
      >(notificationsQueryKey);
      const unreadCount = queryClient.getQueryData<{ count: number }>(
        unreadCountQueryKey,
      );
      let updatedCount = 0;
      queryClient.setQueryData<InfiniteData<NotificationPage>>(
        notificationsQueryKey,
        (data) =>
          data
            ? {
                ...data,
                pages: data.pages.map((page) => ({
                  ...page,
                  items: page.items.map((item) => {
                    if (item.read || (ids && !ids.includes(item.id))) {
                      return item;
                    }
                    updatedCount += 1;
                    return { ...item, read: true };
                  }),
                })),
              }
            : data,
      );
      queryClient.setQueryData<{ count: number }>(unreadCountQueryKey, {
        count: Math.max(0, (unreadCount?.count ?? 0) - updatedCount),
      });
      return { notifications, unreadCount };
    },
    onError: (error, _ids, context) => {
      queryClient.setQueryData(notificationsQueryKey, context?.notifications);
      queryClient.setQueryData(unreadCountQueryKey, context?.unreadCount);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to mark notifications read.",
      );
    },
    onSuccess: ({ count }) => {
      queryClient.setQueryData(unreadCountQueryKey, { count });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey });
    },
  });
}

export type NotificationCacheSnapshot = [QueryKey, unknown][];
