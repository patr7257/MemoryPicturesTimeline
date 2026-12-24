// Three challenges per Copenhagen month and person, worked out from the facts:
// nothing is stored. The pick uses only what existed when the month began, so
// doing one never swaps it for another. Pure.
import { hashCode } from "../scrapbook";
import type { LoginFacts, PersonFacts, VacationFact } from "./facts";
import { hasStarted } from "./stamps";
import { addMonths, DAY_MS, dayOf, monthStart } from "./time";
import type { Challenge } from "./types";

export const CHALLENGE_XP = 50;
export const CHALLENGES_PER_MONTH = 3;

type Ctx = {
  personId: string;
  month: string;
  start: number;
  login: LoginFacts;
  // Vacations the person is on that existed, and had begun, when the month did.
  before: VacationFact[];
  // The part of the month that counts: from the first counted event on.
  from: number;
  to: number;
  daysLeft: number;
  tripById: ReadonlyMap<string, VacationFact>;
  yearAgo: string;
};

type Def = { key: string; label: string; goal: number; canDo(c: Ctx): boolean; done(c: Ctx): number };

const count = <T>(rows: Iterable<T>): number => new Set(rows).size;
const within = (c: Ctx, at: number) => at >= c.from && at < c.to;
const eventsOf = (c: Ctx, kind: string) =>
  (c.login.events ?? []).filter((e) => e.kind === kind && within(c, e.createdAt));
const notesIn = (c: Ctx) => c.login.notes.filter((n) => within(c, n.createdAt) && c.tripById.has(n.tripId));
const photosBefore = (c: Ctx, trips: readonly VacationFact[]) =>
  trips.flatMap((t) => t.photos.filter((p) => p.createdAt < c.start));
const mine = (c: Ctx, userId: string | null) => userId !== null && c.login.userIds.includes(userId);
const isOld = (c: Ctx, t: VacationFact) => t.startDate < c.yearAgo;

const DEFS: readonly Def[] = [
  {
    key: "old_notes",
    label: "Write a note on 3 photos from more than a year ago",
    goal: 3,
    canDo: (c) => photosBefore(c, c.before.filter((t) => isOld(c, t))).length >= 3,
    done: (c) =>
      count(notesIn(c).filter((n) => n.photoId !== null && isOld(c, c.tripById.get(n.tripId)!)).map((n) => n.photoId)),
  },
  {
    key: "notes_around",
    label: "Write notes on 3 different vacations",
    goal: 3,
    canDo: (c) => c.before.length >= 3,
    done: (c) => count(notesIn(c).map((n) => n.tripId)),
  },
  {
    key: "notes_for_others",
    label: "Write a note on 2 photos someone else added",
    goal: 2,
    canDo: (c) => photosBefore(c, c.before).filter((p) => !mine(c, p.uploaderId)).length >= 2,
    done: (c) => {
      const others = new Set(
        [...c.tripById.values()].flatMap((t) => t.photos.filter((p) => !mine(c, p.uploaderId)).map((p) => p.id)),
      );
      return count(notesIn(c).map((n) => n.photoId).filter((id) => id !== null && others.has(id)));
    },
  },
  {
    key: "first_views",
    label: "Look through 2 vacations for the first time",
    goal: 2,
    canDo: (c) => {
      const seen = new Set(
        (c.login.events ?? []).filter((e) => e.kind === "vacation_view" && e.createdAt < c.start).map((e) => e.key),
      );
      return c.before.filter((t) => !mine(c, t.createdBy) && !seen.has(t.id)).length >= 2;
    },
    done: (c) => eventsOf(c, "vacation_view").length,
  },
  {
    key: "slideshows",
    label: "Watch a slideshow to its end in 2 different weeks",
    goal: 2,
    canDo: (c) => c.daysLeft >= 8 && photosBefore(c, c.before).length > 0,
    done: (c) => eventsOf(c, "slideshow_finished").length,
  },
  {
    key: "active_days",
    label: "Open the app on 8 different days",
    goal: 8,
    canDo: (c) => c.daysLeft >= 8,
    done: (c) => eventsOf(c, "app_open").length,
  },
  {
    key: "on_this_day",
    label: "Open a vacation on the date it began, years ago",
    goal: 1,
    canDo: (c) => {
      const from = dayOf(c.from).slice(5);
      return c.before.some((t) => {
        const day = t.startDate.slice(5);
        return (
          day.slice(0, 2) === c.month.slice(5) &&
          day >= from &&
          day !== "02-29" &&
          t.startDate.slice(0, 4) < c.month.slice(0, 4)
        );
      });
    },
    done: (c) => eventsOf(c, "on_this_day").length,
  },
  {
    // More than the Free plan holds in all, so this family has room for more.
    key: "new_photos",
    label: "Add 5 photos to your vacations",
    goal: 5,
    canDo: (c) => photosBefore(c, c.login.touched).filter((p) => mine(c, p.uploaderId)).length > 50,
    done: (c) =>
      [...c.tripById.values()].reduce(
        (n, t) => n + t.photos.filter((p) => mine(c, p.uploaderId) && within(c, p.createdAt)).length,
        0,
      ),
  },
];

const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));

// Fewer than three only for someone who cannot do three. Empty without a login
// and before the events table exists.
export function challengesFor(facts: PersonFacts, month: string, now: number): Challenge[] {
  const { login } = facts;
  if (!login?.events) return [];
  const start = monthStart(month);
  const to = monthStart(addMonths(month, 1));
  // Nothing from before the first counted event counts.
  const first = login.events.reduce((min, e) => Math.min(min, e.createdAt), now);
  const from = Math.max(start, first);
  const today = dayOf(now);
  const all = new Map([...login.touched, ...facts.vacations].map((t) => [t.id, t]));
  const ctx: Ctx = {
    personId: facts.personId,
    month,
    start,
    login,
    before: facts.vacations.filter((t) => t.createdAt < start && t.startDate < `${month}-01`),
    from,
    to,
    daysLeft: Math.ceil((to - from) / DAY_MS),
    tripById: new Map([...all].filter(([, t]) => hasStarted(t, today))),
    yearAgo: `${addMonths(month, -12)}-01`,
  };
  const can = DEFS.filter((d) => d.canDo(ctx))
    .map((d) => ({ d, order: hashCode(`${d.key}:${facts.personId}`) }))
    .sort((a, b) => a.order - b.order || (a.d.key < b.d.key ? -1 : 1))
    .map(({ d }) => d);
  // Each month moves three places on, so the same ones do not come back at once.
  const offset = monthIndex(month) * CHALLENGES_PER_MONTH;
  return can.slice(0, CHALLENGES_PER_MONTH).map((_, i) => {
    const d = can[(offset + i) % can.length];
    return { key: `${month}:${d.key}`, label: d.label, done: Math.min(d.goal, d.done(ctx)), goal: d.goal, xp: CHALLENGE_XP };
  });
}

// Finished challenges in every month since the first counted event.
export function finishedChallenges(facts: PersonFacts, now: number): number {
  const events = facts.login?.events ?? [];
  if (events.length === 0) return 0;
  const last = dayOf(now).slice(0, 7);
  let n = 0;
  let month = dayOf(Math.min(now, ...events.map((e) => e.createdAt))).slice(0, 7);
  for (; month <= last; month = addMonths(month, 1)) {
    n += challengesFor(facts, month, now).filter((c) => c.done >= c.goal).length;
  }
  return n;
}
