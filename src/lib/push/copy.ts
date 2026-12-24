// Title, body, tag and deep link per notification type. Real content is
// allowed (trip title, person name, count); never photos, place names or the
// words of a note. The bell builds its lines from these too.
import { eventKey } from "../notifications/key";
import { pushSnippet, type PushPayload } from "./payload";

const TITLE_MAX = 80;

export function photosAddedPayload(input: {
  uploaderName: string;
  count: number;
  tripId: string;
  tripTitle: string;
}): PushPayload {
  const who = pushSnippet(input.uploaderName, 40) || "Someone";
  const trip = pushSnippet(input.tripTitle, TITLE_MAX);
  const n = input.count;
  return {
    title: "New photos",
    body: `${who} added ${n} ${n === 1 ? "photo" : "photos"} to ${trip}`,
    // Same tag as trip_created for the same trip: the device collapses them.
    tag: `trip-${input.tripId}`,
    url: `/trips/${input.tripId}`,
  };
}

export function tripCreatedPayload(input: { tripId: string; tripTitle: string }): PushPayload {
  return {
    id: eventKey.vacation(input.tripId),
    title: "New vacation",
    body: `New vacation: ${pushSnippet(input.tripTitle, TITLE_MAX)}`,
    tag: `trip-${input.tripId}`,
    url: `/trips/${input.tripId}`,
  };
}

export type OnThisDayItem = { id: string; title: string; yearsAgo: number };

const ago = (n: number) => `${n} ${n === 1 ? "year" : "years"} ago`;

export function onThisDayPayload(items: OnThisDayItem[], dayKey: string): PushPayload | null {
  if (items.length === 0) return null;
  const tag = `on-this-day-${dayKey}`;
  if (items.length === 1) {
    const [t] = items;
    return {
      title: "On this day",
      body: `${ago(t.yearsAgo)} today: ${pushSnippet(t.title, TITLE_MAX)}`,
      tag,
      url: `/trips/${t.id}`,
    };
  }
  return {
    title: "On this day",
    body: items.map((t) => `${pushSnippet(t.title, 40)} (${ago(t.yearsAgo)})`).join(", "),
    tag,
    url: "/",
  };
}

export function tripSharedPayload(input: { tripId: string; tripTitle: string }): PushPayload {
  return {
    id: eventKey.vacation(input.tripId),
    title: "Shared with you",
    body: `You can see ${pushSnippet(input.tripTitle, TITLE_MAX)} now`,
    tag: `trip-${input.tripId}`,
    url: `/trips/${input.tripId}`,
  };
}

export function tripTaggedPayload(input: { tripId: string; tripTitle: string }): PushPayload {
  return {
    id: eventKey.tagged(input.tripId),
    title: "You were tagged",
    body: `You were added to ${pushSnippet(input.tripTitle, TITLE_MAX)}`,
    tag: `trip-${input.tripId}`,
    url: `/trips/${input.tripId}`,
  };
}

export function notesAddedPayload(input: {
  authorName: string;
  count: number;
  tripId: string;
  tripTitle: string;
  // The photo the newest note is on.
  photoId: string | null;
}): PushPayload {
  const who = pushSnippet(input.authorName, 40) || "Someone";
  const n = input.count;
  return {
    title: n === 1 ? "New note" : "New notes",
    body: `${who} wrote ${n === 1 ? "a note" : `${n} notes`} on ${pushSnippet(input.tripTitle, TITLE_MAX)}`,
    tag: `notes-${input.tripId}`,
    url: `/trips/${input.tripId}${input.photoId ? `?photo=${input.photoId}` : ""}`,
  };
}

// familyLabel: the name as it reads inside a sentence.
export function familyJoinedPayload(input: { names: string[]; familyId: string; familyLabel: string }): PushPayload {
  const names = input.names.map((n) => pushSnippet(n, 40));
  const who = names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return {
    title: "New in the family",
    body: `${who} joined ${pushSnippet(input.familyLabel, TITLE_MAX)}`,
    tag: `family-${input.familyId}`,
    url: `/settings/my-family/${input.familyId}`,
  };
}

export function stampPayload(input: { countryKey: string; countryName: string }): PushPayload {
  return {
    id: eventKey.stamp(input.countryKey),
    title: "New stamp",
    body: `${input.countryName} is in your passport now`,
    tag: `stamp-${input.countryKey}`,
    url: "/passport",
  };
}

export function rankPayload(input: { level: number; rankName: string }): PushPayload {
  return {
    id: eventKey.rank(input.level),
    title: "New rank",
    body: `You reached rank ${input.level}: ${input.rankName}`,
    tag: "rank",
    url: "/passport",
  };
}
