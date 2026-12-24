// Facts to stamps. Pure. The rules are in
// docs/superpowers/specs/2026-12-24-passport-xp-design.md.
import { countryByKey } from "../country-catalog";
import { hashCode } from "../scrapbook";
import type { PersonFacts, VacationFact } from "./facts";
import type { Stamp, StampDate } from "./types";

type CountryVisit = { firstPhotoAt: number | null; city: string | null };

// The countries of one vacation, by the same evidence as the countries map
// (vacationPoints): its located photos, or its own place when it has none.
export function countriesOf(v: VacationFact): Map<string, CountryVisit> {
  const out = new Map<string, CountryVisit>();
  const located = v.photos.filter((p) => p.located);
  if (located.length === 0) {
    if (v.placeKey !== null) out.set(v.placeKey, { firstPhotoAt: null, city: null });
    return out;
  }
  const byTime = [...located].sort(
    (a, b) => (a.takenAt ?? Infinity) - (b.takenAt ?? Infinity) || (a.id < b.id ? -1 : 1),
  );
  for (const p of byTime) {
    if (p.countryKey === null) continue;
    const seen = out.get(p.countryKey);
    if (!seen) out.set(p.countryKey, { firstPhotoAt: p.takenAt, city: p.city });
    else if (seen.city === null) seen.city = p.city;
  }
  return out;
}

export const hasStarted = (v: { startDate: string }, today: string): boolean => v.startDate <= today;

type Draft = { id: string; countryKey: string; date: StampDate; order: string; at: number; place: string | null; trip: Stamp["trip"] };

const pad = (year: number) => String(year).padStart(4, "0");

// "2019" sorts before "2019-01-01", and "~" after every digit.
const orderOf = (date: StampDate): string =>
  date.kind === "day" ? date.date : date.kind === "year" ? pad(date.year) : "~";

const compare = (a: Draft, b: Draft): number => {
  if (a.order !== b.order) return a.order < b.order ? -1 : 1;
  if (a.at !== b.at) return a.at < b.at ? -1 : 1;
  if (a.countryKey !== b.countryKey) return a.countryKey < b.countryKey ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

// Every stamp of a person, in passport order. today is the Copenhagen day.
export function buildStamps(facts: Pick<PersonFacts, "visited" | "vacations">, today: string): Stamp[] {
  const thisYear = Number(today.slice(0, 4));
  const visited = new Map(facts.visited.map((r) => [r.countryKey, r]));
  const drafts: Draft[] = [];
  const firstYear = new Map<string, number>();
  const comingYears = new Map<string, Set<number>>();

  for (const v of facts.vacations) {
    const year = Number(v.startDate.slice(0, 4));
    const countries = countriesOf(v);
    for (const [key, visit] of countries) {
      if (!visited.has(key)) continue;
      if (!hasStarted(v, today)) {
        comingYears.set(key, (comingYears.get(key) ?? new Set()).add(year));
        continue;
      }
      firstYear.set(key, Math.min(year, firstYear.get(key) ?? Infinity));
      const date: StampDate = { kind: "day", date: v.startDate };
      drafts.push({
        id: `${v.id}:${key}`,
        countryKey: key,
        date,
        order: orderOf(date),
        at: visit.firstPhotoAt ?? Infinity,
        // The vacation's own place names one spot, so only when there is one country.
        place: visit.city ?? (countries.size === 1 ? v.place : null),
        trip: { id: v.id, title: v.title, startDate: v.startDate, endDate: v.endDate },
      });
    }
  }

  for (const [key, row] of visited) {
    const first = firstYear.get(key);
    if (first !== undefined) {
      // An automatic year can be stale, so only one set by hand counts.
      if (!row.byHand || row.year === null || row.year >= first) continue;
    } else {
      if (row.year !== null && row.year > thisYear) continue;
      // Only known from a vacation still to come: it waits for the start. A
      // note alone also marks the row as edited, so its year decides as well.
      const coming = comingYears.get(key);
      if (coming && (!row.byHand || (row.year !== null && coming.has(row.year)))) continue;
    }
    const date: StampDate = row.year === null ? { kind: "none" } : { kind: "year", year: row.year };
    drafts.push({ id: key, countryKey: key, date, order: orderOf(date), at: Infinity, place: null, trip: null });
  }

  const visits = new Map<string, number>();
  return drafts.sort(compare).map((d) => {
    const visit = (visits.get(d.countryKey) ?? 0) + 1;
    visits.set(d.countryKey, visit);
    return {
      id: d.id,
      countryKey: d.countryKey,
      countryName: countryByKey(d.countryKey)?.name ?? d.countryKey,
      date: d.date,
      place: d.place,
      visit,
      variant: hashCode(d.id),
      trip: d.trip,
    };
  });
}

export type VisibleTrips = "all" | ReadonlySet<string>;

export const visibleVacations = (vacations: readonly VacationFact[], visible: VisibleTrips): VacationFact[] =>
  vacations.filter((v) => visible === "all" || visible.has(v.id));

// The stamps a viewer may see. Hidden vacations are taken out of the facts
// before anything is built, so nothing (a count, an order, a missing year
// stamp) can hint at one: a country left without a vacation falls back to its
// visited row, which is what /countries shows.
export function redactStamps(
  facts: Pick<PersonFacts, "visited" | "vacations">,
  visible: VisibleTrips,
  today: string,
): Stamp[] {
  return buildStamps({ visited: facts.visited, vacations: visibleVacations(facts.vacations, visible) }, today);
}

export const stampYear = (s: Stamp): number | null =>
  s.date.kind === "day" ? Number(s.date.date.slice(0, 4)) : s.date.kind === "year" ? s.date.year : null;
