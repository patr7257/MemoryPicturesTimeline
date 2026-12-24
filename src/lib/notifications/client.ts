"use client";

// The browser's side of the bell. Never imported by the example under /demo.
import type { NotificationItem, NotificationPage } from "./types";

// Something was read, here or by opening a push. detail: the id, or "all".
export const READ_EVENT = "vt:notifications-read";
// The server knows about it now, so the count can be asked for again.
export const SAVED_EVENT = "vt:notifications-saved";

const get = async <T,>(query: string): Promise<T | null> => {
  const res = await fetch(`/api/notifications?${query}`).catch(() => null);
  return res?.ok ? ((await res.json().catch(() => null)) as T | null) : null;
};

// Null when it did not work.
export const fetchUnread = async (): Promise<number | null> => (await get<{ unread: number }>("count=1"))?.unread ?? null;

export function fetchNotifications(opts: {
  limit: number;
  unread?: boolean;
  after?: NotificationItem;
}): Promise<NotificationPage | null> {
  const query = new URLSearchParams({ limit: String(opts.limit) });
  if (opts.unread) query.set("unread", "1");
  if (opts.after) query.set("before", `${opts.after.at}_${opts.after.id}`);
  return get<NotificationPage>(query.toString());
}

// Shows at once and is saved behind it, also when a link is being followed.
export async function markRead(read: string): Promise<boolean> {
  window.dispatchEvent(new CustomEvent(READ_EVENT, { detail: read }));
  const res = await fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ read }),
    keepalive: true,
  }).catch(() => null);
  window.dispatchEvent(new Event(SAVED_EVENT));
  return res?.ok ?? false;
}
