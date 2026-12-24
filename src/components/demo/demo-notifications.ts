// Five made-up notifications for the bell of the example, about what the example
// family really has: its vacations, notes and photos. Pure; nothing is stored.
import { countryByKey } from "../../lib/country-catalog";
import { DEMO_FAMILY, DEMO_NOTES, DEMO_PEOPLE, DEMO_PHOTO_ENTRIES, DEMO_TRIPS } from "../../lib/demo/data";
import { demoHref, tripHref } from "../../lib/demo/ids";
import type { NotificationItem } from "../../lib/notifications/types";
import { DAY_MS, dayOf } from "../../lib/passport/time";

const HOUR = 3_600_000;
// The visitor is the first person, as in the passport.
const VISITOR = DEMO_PEOPLE[0].id;

const nameOf = (id: string) => DEMO_PEOPLE.find((p) => p.id === id)?.name ?? "";
const titleOf = (tripId: string) => DEMO_TRIPS.find((t) => t.id === tripId)?.title ?? "";
const newest = [...DEMO_TRIPS].sort((a, b) => b.startDate.localeCompare(a.startDate));

// The last day a vacation began on, in an earlier year.
function lastAnniversary(now: number) {
  const today = dayOf(now);
  const days = DEMO_TRIPS.flatMap((trip) => {
    // 29 February has none in most years.
    if (trip.startDate.endsWith("-02-29")) return [];
    const thisYear = `${today.slice(0, 4)}${trip.startDate.slice(4)}`;
    const day = thisYear <= today ? thisYear : `${Number(today.slice(0, 4)) - 1}${trip.startDate.slice(4)}`;
    const years = Number(day.slice(0, 4)) - Number(trip.startDate.slice(0, 4));
    return years > 0 ? [{ trip, day, years }] : [];
  });
  return days.sort((a, b) => b.day.localeCompare(a.day))[0];
}

export function demoNotifications(now: number): NotificationItem[] {
  const note = DEMO_NOTES.findLast((n) => n.authorId !== VISITOR)!;
  const others = (tripId: string) => DEMO_PHOTO_ENTRIES.filter((p) => p.tripId === tripId && p.uploaderId !== VISITOR);
  const withPhotos = newest.find((t) => others(t.id).length > 0)!;
  const uploader = others(withPhotos.id)[0].uploaderId;
  const photos = others(withPhotos.id).filter((p) => p.uploaderId === uploader).length;
  const memory = lastAnniversary(now);
  const stampTrip = newest.find((t) => !DEMO_TRIPS.some((o) => o.countryKey === t.countryKey && o.startDate < t.startDate))!;
  const latest = DEMO_PEOPLE.at(-1)!;

  const items: NotificationItem[] = [
    {
      id: "demo-note",
      type: "note_added",
      title: "New note",
      text: `${nameOf(note.authorId)} wrote a note on ${titleOf(note.tripId)}: "${note.body}"`,
      href: tripHref(note.tripId),
      at: now - 2 * HOUR,
      read: false,
    },
    {
      id: "demo-photos",
      type: "photos_added",
      title: "New photos",
      text: `${nameOf(uploader)} added ${photos} ${photos === 1 ? "photo" : "photos"} to ${withPhotos.title}`,
      href: tripHref(withPhotos.id),
      at: now - 26 * HOUR,
      read: false,
    },
    {
      id: "demo-memory",
      type: "on_this_day",
      title: "On this day",
      text: `${memory.years} ${memory.years === 1 ? "year" : "years"} ago: ${memory.trip.title}`,
      href: tripHref(memory.trip.id),
      // In the morning, and never later than now.
      at: Math.min(Date.parse(`${memory.day}T06:00:00.000Z`), now - HOUR),
      read: true,
    },
    {
      id: "demo-stamp",
      type: "passport",
      title: "New stamp",
      text: `${countryByKey(stampTrip.countryKey)?.name ?? stampTrip.locationName} is in your passport now`,
      href: demoHref("/passport"),
      at: now - 5 * DAY_MS,
      read: true,
    },
    {
      id: "demo-family",
      type: "family_joined",
      title: "New in the family",
      text: `${latest.name} joined ${DEMO_FAMILY.name.replace(/^The /, "the ")}`,
      href: demoHref("/family"),
      at: now - 40 * DAY_MS,
      read: true,
    },
  ];
  return items.sort((a, b) => b.at - a.at);
}

// Known before the list is made, so the page built ahead of time shows it.
export const DEMO_UNREAD = 2;
