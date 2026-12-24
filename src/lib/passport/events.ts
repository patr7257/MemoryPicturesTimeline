// Using the app: which events exist, what a client may report and what is
// stored for it. Pure, and shared by the browser (report.ts) and the server
// (/api/xp). What an event is worth is decided on read, in xp.ts.
import { isUuid } from "../access-policy";
import { dayOf, weekOf } from "./time";

const TRIP_KINDS = ["vacation_view", "vacation_shared"] as const;
// Things that count once, ever.
const ONCE_KINDS = [
  "globe_flight",
  "map_opened",
  "cast_connected",
  "map_shared",
  "vacation_shared",
  "postcard_turned",
  "how_it_works",
] as const;

export const REPORT_KINDS = ["app_open", "notification_open", "vacation_view", "slideshow_finished", ...ONCE_KINDS] as const;
export type XpReportKind = (typeof REPORT_KINDS)[number];
// on_this_day is worked out by the server from a vacation_view, never reported.
export type XpEventKind = XpReportKind | "on_this_day";

export type XpReport = { kind: XpReportKind; tripId: string | null; push: string | null };

export const NOTIFICATIONS_PER_DAY = 2;

// The query parameter a notification's address carries (payload.ts).
export const PUSH_PARAM = "push";
const PUSH_ID = /^[A-Za-z0-9-]{8,40}$/;

const includes = <T extends string>(list: readonly T[], x: unknown): x is T => list.includes(x as T);

// Null for anything that is not exactly a known report.
export function parseXpReport(raw: unknown): XpReport | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { kind, tripId, push } = raw as Record<string, unknown>;
  if (!includes(REPORT_KINDS, kind)) return null;
  const needsTrip = includes(TRIP_KINDS, kind);
  if (needsTrip && !isUuid(tripId)) return null;
  const needsPush = kind === "notification_open";
  if (needsPush && !(typeof push === "string" && PUSH_ID.test(push))) return null;
  return { kind, tripId: needsTrip ? (tripId as string) : null, push: needsPush ? (push as string) : null };
}

export type EventTrip = { id: string; startDate: string; createdBy: string | null };
export type NewXpEvent = { kind: XpEventKind; key: string; day: string };

export type XpEventStore = {
  // The vacation when this viewer may see it, else null.
  visibleTrip(tripId: string): Promise<EventTrip | null>;
  countOnDay(kind: XpEventKind, day: string): Promise<number>;
  // A row that is already there (same user, kind and key) is left alone.
  insert(rows: readonly NewXpEvent[]): Promise<void>;
};

const isAnniversary = (startDate: string, today: string): boolean =>
  startDate.slice(5) === today.slice(5) && startDate.slice(0, 4) < today.slice(0, 4);

export async function recordXpEvent(
  store: XpEventStore,
  viewer: { userId: string },
  report: XpReport,
  now: number,
): Promise<"recorded" | "ignored" | "not_found"> {
  const day = dayOf(now);
  const rows: NewXpEvent[] = [];
  const { kind } = report;

  if (report.tripId !== null) {
    const trip = await store.visibleTrip(report.tripId);
    if (!trip) return "not_found";
    if (kind === "vacation_view") {
      // Someone else's vacation, and one that has begun.
      if (trip.createdBy !== viewer.userId && trip.startDate <= day) rows.push({ kind, key: trip.id, day });
      if (isAnniversary(trip.startDate, day)) rows.push({ kind: "on_this_day", key: day, day });
    }
  }
  if (kind === "app_open") rows.push({ kind, key: day, day });
  if (kind === "slideshow_finished") rows.push({ kind, key: weekOf(day), day });
  if (report.push !== null) {
    if ((await store.countOnDay(kind, day)) < NOTIFICATIONS_PER_DAY) rows.push({ kind, key: report.push, day });
  }
  if (includes(ONCE_KINDS, kind)) rows.push({ kind, key: "once", day });

  if (rows.length === 0) return "ignored";
  await store.insert(rows);
  return "recorded";
}

// Postgres "undefined_table", also when the driver error is wrapped: the
// xp_events table arrives by a migration that is run by hand, maybe after the
// deploy. Until then nothing is counted and everything else works.
export function isMissingTable(err: unknown): boolean {
  for (let e = err, i = 0; typeof e === "object" && e !== null && i < 5; e = (e as { cause?: unknown }).cause, i++) {
    if ((e as { code?: unknown }).code === "42P01") return true;
  }
  return false;
}
