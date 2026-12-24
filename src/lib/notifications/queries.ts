// What the bell and /notifications show one viewer. Every fact is loaded through
// the viewer's own access, now: a row about something they may not see any more
// finds no fact and is neither listed nor counted (items.ts).
import "server-only";

import { and, count, desc, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { comments, photos, trips } from "@/db/schema";
import { visibleTripIds } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import { getViewerFamilies, getVisiblePeople } from "@/lib/family-queries";
import { familyLabel } from "@/lib/invite";
import { dayOf } from "@/lib/passport/time";
import { activityKey, buildItems, type NotificationFacts, type NotificationRow } from "./items";
import { pageOf } from "./rules";
import { readNotifications } from "./store";
import type { NotificationItem, NotificationPage } from "./types";

const present = (ids: (string | null)[]): string[] => [...new Set(ids.filter((id) => id !== null))];

// The Copenhagen day of a stored (UTC) time. Without parameters, so Postgres sees
// the same expression in the select and in the group by.
const photoDay = sql<string>`to_char(${photos.createdAt} at time zone 'UTC' at time zone 'Europe/Copenhagen', 'YYYY-MM-DD')`;

async function loadFacts(viewer: Viewer, rows: readonly NotificationRow[]): Promise<NotificationFacts> {
  const db = getDb();
  const none = Promise.resolve([]);
  const about = present(rows.map((r) => r.tripId));
  const visible = about.length > 0 ? await visibleTripIds(viewer) : new Set<string>();
  const tripIds = visible === "all" ? about : about.filter((id) => visible.has(id));
  const open = new Set(tripIds);
  const did = (type: string) => rows.filter((r) => r.type === type && r.tripId !== null && open.has(r.tripId));
  const [added, wrote] = [did("photos_added"), did("note_added")];
  const uploaders = present(added.map((r) => r.actorId));
  const authors = present(wrote.map((r) => r.actorId));
  const joined = rows.some((r) => r.type === "family_joined");

  const [tripRows, photoRows, noteRows, userRows, families, people] = await Promise.all([
    tripIds.length > 0
      ? db.select({ id: trips.id, title: trips.title, startDate: trips.startDate }).from(trips).where(inArray(trips.id, tripIds))
      : none,
    uploaders.length > 0
      ? db
          .select({ tripId: photos.tripId, userId: photos.uploaderId, day: photoDay, n: count() })
          .from(photos)
          .where(and(inArray(photos.tripId, present(added.map((r) => r.tripId))), inArray(photos.uploaderId, uploaders)))
          .groupBy(photos.tripId, photos.uploaderId, photoDay)
      : none,
    authors.length > 0
      ? db
          .select({
            tripId: comments.tripId,
            userId: comments.authorId,
            photoId: comments.photoId,
            body: comments.body,
            createdAt: comments.createdAt,
          })
          .from(comments)
          .where(and(inArray(comments.tripId, present(wrote.map((r) => r.tripId))), inArray(comments.authorId, authors)))
          .orderBy(desc(comments.createdAt))
      : none,
    uploaders.length + authors.length > 0
      ? db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, [...uploaders, ...authors]))
      : none,
    joined ? getViewerFamilies(viewer) : none,
    joined ? getVisiblePeople(viewer) : none,
  ]);

  const names = new Map(people.map((p) => [p.id, p.name]));
  const notes = new Map<string, { count: number; photoId: string | null; body: string }>();
  // Newest first, so the first of a day is the one that is quoted and opened.
  for (const n of noteRows) {
    const key = activityKey(n.tripId, n.userId, dayOf(n.createdAt.getTime()));
    const seen = notes.get(key);
    if (seen) seen.count += 1;
    else notes.set(key, { count: 1, photoId: n.photoId, body: n.body });
  }
  return {
    trips: new Map(tripRows.map((t) => [t.id, t])),
    families: new Map(
      families.map((f) => [
        f.id,
        {
          label: familyLabel(f.name),
          people: new Map(f.memberIds.flatMap((id): [string, string][] => (names.has(id) ? [[id, names.get(id)!]] : []))),
        },
      ]),
    ),
    userNames: new Map(userRows.map((u) => [u.id, u.name])),
    photos: new Map(photoRows.map((p) => [activityKey(p.tripId ?? "", p.userId, p.day), Number(p.n)])),
    notes,
  };
}

async function itemsFor(viewer: Viewer, unreadOnly = false): Promise<NotificationItem[]> {
  const rows = await readNotifications(viewer.userId, unreadOnly);
  return rows.length === 0 ? [] : buildItems(rows, await loadFacts(viewer, rows));
}

export async function getNotifications(viewer: Viewer, opts: Parameters<typeof pageOf>[1]): Promise<NotificationPage> {
  return pageOf(await itemsFor(viewer), opts);
}

// One small read when there is nothing new, which is most of the time.
export const countUnread = async (viewer: Viewer): Promise<number> => (await itemsFor(viewer, true)).length;
