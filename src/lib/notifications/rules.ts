// The decisions behind the bell. Pure: the database is a function here, so all of
// it is tested without one.
import type { NotificationData } from "../../db/schema";
import type { PushPayload } from "../push/payload";
import type { NotificationType } from "../push/registry";
import type { NotificationItem, NotificationPage } from "./types";

export const IN_POPUP = 5;
export const PER_PAGE = 20;
export const KEEP_READ_DAYS = 90;
export const MAX_PER_PERSON = 200;

export type NotificationEvent = {
  type: NotificationType;
  key: string;
  // Who did it. They are never told.
  actorId?: string | null;
  tripId?: string;
  familyId?: string;
  data?: NotificationData;
  // When it happened, by default now.
  at?: Date;
  // The key is told again as it grows (more photos the same day): a newer `at`
  // moves the row to the top and makes it unread. Otherwise a repeat changes nothing.
  grows?: boolean;
};

export type NotificationSink = {
  // Writes one row per user and returns who got a new or renewed one. Null while
  // the table does not exist.
  add(userIds: string[], event: NotificationEvent): Promise<string[] | null>;
  push(type: NotificationType, payload: PushPayload, userIds: string[]): Promise<unknown>;
};

export const recipients = (audience: readonly string[], actorId?: string | null): string[] =>
  [...new Set(audience)].filter((id) => id !== actorId);

// Lists the event for everyone in the audience but the person who did it, and
// pushes it (when there is a payload) to those who had not been told. Before the
// table exists everyone gets the push. Preferences are the push's own business.
export async function tell(
  sink: NotificationSink,
  audience: readonly string[],
  event: NotificationEvent,
  payload?: PushPayload,
): Promise<string[]> {
  const to = recipients(audience, event.actorId);
  if (to.length === 0) return [];
  const told = (await sink.add(to, event)) ?? to;
  if (payload && told.length > 0) await sink.push(event.type, payload, told);
  return told;
}

const NEW_LOGIN_MS = 7 * 86_400_000;

// What to do about someone's rank. `known` is the highest level stored for them.
// The first look at a login that has been around only remembers the level: it was
// reached long ago. A new login started at 1, so anything above is news.
export function rankStep(input: { known: number | null; level: number; loginAge: number }): "tell" | "remember" | "nothing" {
  const { known, level, loginAge } = input;
  if (known !== null) return level > known ? "tell" : "nothing";
  return loginAge < NEW_LOGIN_MS && level > 1 ? "tell" : "remember";
}

const newestFirst = (a: NotificationItem, b: NotificationItem) => b.at - a.at || (a.id < b.id ? 1 : -1);

// `before` is the last item of the page before. It is compared and not looked up,
// so it still works when that item is read or gone.
export function pageOf(
  items: readonly NotificationItem[],
  opts: { limit: number; unread?: boolean; before?: { at: number; id: string } | null },
): NotificationPage {
  const { before } = opts;
  const rest = [...items]
    .sort(newestFirst)
    .filter((i) => !opts.unread || !i.read)
    .filter((i) => !before || i.at < before.at || (i.at === before.at && i.id < before.id));
  return {
    items: rest.slice(0, opts.limit),
    more: rest.length > opts.limit,
    unread: items.filter((i) => !i.read).length,
  };
}

export function parseCursor(raw: string | null): { at: number; id: string } | null {
  const m = /^(\d{1,15})_([0-9a-f]{32})$/.exec(raw ?? "");
  return m ? { at: Number(m[1]), id: m[2] } : null;
}

// What was read: one id, or all of them.
export function withRead(items: readonly NotificationItem[], read: string): NotificationItem[] {
  return items.map((i) => (!i.read && (read === "all" || i.id === read) ? { ...i, read: true } : i));
}
