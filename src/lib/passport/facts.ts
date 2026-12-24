// What the rules are fed: plain facts per person, loaded by queries.ts. These
// are raw (they hold vacations some viewers may not open) and never leave the
// server; only the redacted PassportView does. Instants are UTC milliseconds.
import type { XpEventKind } from "./events";

export type PhotoFact = {
  id: string;
  uploaderId: string;
  createdAt: number;
  takenAt: number | null;
  // Has a location; countryKey is still null when that spot is in no country.
  located: boolean;
  countryKey: string | null;
  city: string | null;
  hasCaption: boolean;
};

export type VacationFact = {
  id: string;
  title: string;
  startDate: string;
  endDate: string | null;
  place: string | null;
  // The country of the vacation's own place, used only without a located photo.
  placeKey: string | null;
  createdBy: string | null;
  createdAt: number;
  peopleCount: number;
  // Chosen cover, end date, place and description are all there.
  complete: boolean;
  photos: PhotoFact[];
};

// A row on the person's countries map with the status "visited".
export type VisitedFact = { countryKey: string; year: number | null; byHand: boolean; createdAt: number };

export type NoteFact = { tripId: string; photoId: string | null; createdAt: number };

export type XpEventFact = { kind: XpEventKind; key: string; day: string; createdAt: number };

// What only a person with a login has.
export type LoginFacts = {
  userIds: string[];
  // Vacations they created, uploaded to or wrote on, tagged or not.
  touched: VacationFact[];
  notes: NoteFact[];
  // Since when, null while off.
  pushSince: number | null;
  passkeySince: number | null;
  // When each person they invited first signed in.
  relatives: number[];
  // Null when the table is not there yet.
  events: XpEventFact[] | null;
};

export type PersonFacts = {
  personId: string;
  visited: VisitedFact[];
  // The vacations the person is tagged on.
  vacations: VacationFact[];
  login: LoginFacts | null;
};

// The same person as they stood at an instant: everything added later left out.
export function factsBefore(facts: PersonFacts, cutoff: number): PersonFacts {
  const old = <T extends { createdAt: number }>(rows: readonly T[]) => rows.filter((r) => r.createdAt <= cutoff);
  const since = (at: number | null) => (at !== null && at <= cutoff ? at : null);
  const vacations = (rows: readonly VacationFact[]) => old(rows).map((v) => ({ ...v, photos: old(v.photos) }));
  const { login } = facts;
  return {
    ...facts,
    visited: old(facts.visited),
    vacations: vacations(facts.vacations),
    login: login && {
      ...login,
      touched: vacations(login.touched),
      notes: old(login.notes),
      pushSince: since(login.pushSince),
      passkeySince: since(login.passkeySince),
      relatives: login.relatives.filter((at) => at <= cutoff),
      events: login.events && old(login.events),
    },
  };
}
