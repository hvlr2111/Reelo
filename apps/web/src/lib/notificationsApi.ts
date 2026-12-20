import { z } from "zod";

const notificationSchema = z.object({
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
    .object({
      id: z.string(),
      thumbnailUrl: z.string().nullable(),
    })
    .nullable(),
  isFollowing: z.boolean(),
});

const notificationPageSchema = z.object({
  items: z.array(notificationSchema),
  nextCursor: z.string().nullable(),
});

const unreadCountSchema = z.object({
  count: z.number().int().nonnegative(),
});

const errorSchema = z.object({ error: z.string() });

export type NotificationItemData = z.infer<typeof notificationSchema>;
export type NotificationPage = z.infer<typeof notificationPageSchema>;

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class NotificationsApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "NotificationsApiError";
  }
}

async function requestJson<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const body: unknown = await response.json();

  if (!response.ok) {
    const error = errorSchema.safeParse(body);
    throw new NotificationsApiError(
      error.success ? error.data.error : "Request failed.",
      response.status,
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The server returned an invalid notifications response.");
  }
  return parsed.data;
}

export function getNotifications(
  cursor: string | null,
  limit = 20,
): Promise<NotificationPage> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  return requestJson(`/notifications?${params}`, notificationPageSchema);
}

export function getUnreadCount(): Promise<{ count: number }> {
  return requestJson("/notifications/unread-count", unreadCountSchema);
}

export function markNotificationsRead(
  ids?: string[],
): Promise<{ count: number }> {
  return requestJson("/notifications/read", unreadCountSchema, {
    method: "PATCH",
    body: JSON.stringify(ids === undefined ? {} : { ids }),
  });
}
