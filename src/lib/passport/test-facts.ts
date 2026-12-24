// Small builders for the passport tests.
import type { LoginFacts, PersonFacts, PhotoFact, VacationFact, VisitedFact, XpEventFact } from "./facts";

export const ms = (iso: string) => Date.parse(iso);
export const NOW = ms("2026-12-24T12:00:00.000Z");
export const TODAY = "2026-12-24";
export const LONG_AGO = ms("2025-01-10T09:00:00.000Z");

let n = 0;
export const photo = (extra: Partial<PhotoFact> = {}): PhotoFact => ({
  id: `photo-${++n}`,
  uploaderId: "me",
  createdAt: LONG_AGO,
  takenAt: null,
  located: extra.countryKey != null,
  countryKey: null,
  city: null,
  hasCaption: false,
  ...extra,
});

export const photosIn = (countryKey: string | null, count: number, extra: Partial<PhotoFact> = {}): PhotoFact[] =>
  Array.from({ length: count }, () => photo({ countryKey, ...extra }));

export const trip = (id: string, startDate: string, photos: PhotoFact[], extra: Partial<VacationFact> = {}): VacationFact => ({
  id,
  title: `Title of ${id}`,
  startDate,
  endDate: null,
  place: null,
  placeKey: null,
  createdBy: "me",
  createdAt: LONG_AGO,
  peopleCount: 1,
  complete: false,
  photos,
  ...extra,
});

export const visited = (countryKey: string, year: number | null = null, byHand = false, createdAt = LONG_AGO): VisitedFact => ({
  countryKey,
  year,
  byHand,
  createdAt,
});

export const event = (kind: XpEventFact["kind"], key: string, day: string): XpEventFact => ({
  kind,
  key,
  day,
  createdAt: ms(`${day}T10:00:00.000Z`),
});

export const login = (extra: Partial<LoginFacts> = {}): LoginFacts => ({
  userIds: ["me"],
  touched: [],
  notes: [],
  pushSince: null,
  passkeySince: null,
  relatives: [],
  events: [],
  ...extra,
});

export const person = (extra: Partial<PersonFacts> = {}): PersonFacts => ({
  personId: "person-1",
  visited: [],
  vacations: [],
  login: null,
  ...extra,
});
