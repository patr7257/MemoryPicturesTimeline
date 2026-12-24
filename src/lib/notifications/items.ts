// Rows to what one viewer reads. Pure. The facts hold only what this viewer may see
// now, so a row about anything else (deleted, unshared, untagged, left the family)
// finds nothing and is left out: no title, no name, no count.
import type { NotificationData } from "../../db/schema";
import { countryByKey } from "../country-catalog";
import { RANKS } from "../passport/ranks";
import {
  familyJoinedPayload,
  notesAddedPayload,
  photosAddedPayload,
  rankPayload,
  stampPayload,
  tripSharedPayload,
  tripTaggedPayload,
} from "../push/copy";
import { pushSnippet, type PushPayload } from "../push/payload";
import { isNotificationType } from "../push/registry";
import type { NotificationItem } from "./types";

export type NotificationRow = {
  key: string;
  type: string;
  tripId: string | null;
  familyId: string | null;
  actorId: string | null;
  data: NotificationData;
  createdAt: Date;
  readAt: Date | null;
};

export type NotificationFacts = {
  trips: ReadonlyMap<string, { title: string; startDate: string }>;
  // The viewer's families, with the people in them now. label: inside a sentence.
  families: ReadonlyMap<string, { label: string; people: ReadonlyMap<string, string> }>;
  userNames: ReadonlyMap<string, string>;
  // By activityKey.
  photos: ReadonlyMap<string, number>;
  notes: ReadonlyMap<string, { count: number; photoId: string | null; body: string }>;
};

// What one person did on one vacation on one Copenhagen day.
export const activityKey = (tripId: string, userId: string, day: string): string => `${tripId}|${userId}|${day}`;

type Line = Pick<PushPayload, "title" | "body" | "url">;

function lineOf(row: NotificationRow, facts: NotificationFacts): Line | null {
  const { type, tripId, data } = row;
  if (!isNotificationType(type)) return null;

  if (type === "passport") {
    if (data.silent) return null;
    if (data.countryKey !== undefined) {
      const country = countryByKey(data.countryKey);
      return country ? stampPayload({ countryKey: data.countryKey, countryName: country.name }) : null;
    }
    const rank = RANKS.find((r) => r.level === data.level);
    return rank ? rankPayload({ level: rank.level, rankName: rank.name }) : null;
  }

  if (type === "family_joined") {
    const family = row.familyId === null ? undefined : facts.families.get(row.familyId);
    const names = (data.personIds ?? []).flatMap((id) => family?.people.get(id) ?? []);
    if (!family || names.length === 0) return null;
    return familyJoinedPayload({ names, familyId: row.familyId!, familyLabel: family.label });
  }

  const trip = tripId === null ? undefined : facts.trips.get(tripId);
  if (!trip || tripId === null) return null;
  const about = { tripId, tripTitle: trip.title };
  const did = activityKey(tripId, row.actorId ?? "", data.day ?? "");
  const who = facts.userNames.get(row.actorId ?? "") ?? "";

  switch (type) {
    case "trip_created":
      return { title: "New vacation", body: trip.title, url: `/trips/${tripId}` };
    case "trip_shared":
      return data.tagged ? tripTaggedPayload(about) : tripSharedPayload(about);
    case "photos_added": {
      const count = facts.photos.get(did) ?? 0;
      return count > 0 ? photosAddedPayload({ ...about, uploaderName: who, count }) : null;
    }
    case "note_added": {
      const notes = facts.notes.get(did);
      if (!notes) return null;
      const line = notesAddedPayload({ ...about, authorName: who, ...notes });
      return notes.count === 1 ? { ...line, body: `${line.body}: "${pushSnippet(notes.body, 80)}"` } : line;
    }
    case "on_this_day": {
      const years = Number(data.day?.slice(0, 4)) - Number(trip.startDate.slice(0, 4));
      // The vacation got another date since.
      if (!(years > 0) || data.day?.slice(5) !== trip.startDate.slice(5)) return null;
      return {
        title: "On this day",
        body: `${years} ${years === 1 ? "year" : "years"} ago: ${trip.title}`,
        url: `/trips/${tripId}`,
      };
    }
  }
}

export function buildItems(rows: readonly NotificationRow[], facts: NotificationFacts): NotificationItem[] {
  return rows.flatMap((row) => {
    const line = lineOf(row, facts);
    if (!line || !isNotificationType(row.type)) return [];
    return {
      id: row.key,
      type: row.type,
      title: line.title,
      text: line.body ?? "",
      href: line.url ?? "/timeline",
      at: row.createdAt.getTime(),
      read: row.readAt !== null,
    };
  });
}
