import { API } from "../config/api";
import { api } from "../libs/ajax";
import { buildQuery } from "../hooks/useDataSource";

export type AppNotification = {
  id: number;
  type: string; // Share/notifications.js NOTIFICATION_TYPE
  title: string;
  body: string | null;
  task_id: number | null;
  actor_id: number | null;
  actor_name: string | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationList = {
  rows: AppNotification[];
  has_more: boolean;
  unread: number;
};

// Sự kiện socket
export type NotificationNewPayload = {
  notification: AppNotification;
  unread: number;
};
export type NotificationReadPayload = { ids: number[] | "all"; unread: number };

export const notificationApi = {
  list: (query: { before?: number; limit?: number } = {}) =>
    api<NotificationList>(`${API.NOTIFICATIONS.LIST}${buildQuery(query)}`),
  markRead: (id: number) =>
    api<{ unread: number }>(API.NOTIFICATIONS.READ(id), { method: "PATCH" }),
  markAllRead: () =>
    api<{ unread: number }>(API.NOTIFICATIONS.READ_ALL, { method: "PATCH" }),
};
