// What the server hands to the bell and the page.
import type { NotificationType } from "../push/registry";

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  text: string;
  href: string;
  // UTC milliseconds.
  at: number;
  read: boolean;
};

export type NotificationPage = {
  items: NotificationItem[];
  // There are older ones.
  more: boolean;
  // All unread ones, not only those in items.
  unread: number;
};
