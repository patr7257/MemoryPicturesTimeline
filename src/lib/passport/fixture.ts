// Two made-up passports, built by the real rules: for tests and for looking at
// the page without a database. Nobody in here exists.
import type { LoginFacts, PersonFacts, PhotoFact, VacationFact, VisitedFact } from "./facts";
import { DAY_MS } from "./time";
import type { PassportView, StampDesign } from "./types";
import { buildPassportView, type PassportPerson } from "./view";

export const FIXTURE_NOW = Date.parse("2026-12-24T12:00:00.000Z");
const LONG_AGO = Date.parse("2025-01-10T09:00:00.000Z");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const INGRID: PassportPerson = { id: id(1), name: "Ingrid Example", color: "#1e8526" };
const OTTO: PassportPerson = { id: id(2), name: "Otto Example", color: "#0076c1" };
const NEWCOMER: PassportPerson = { id: id(3), name: "Nora Example", color: "#cd4f66" };

const REGIONS: Record<string, string> = {
  "208": "Northern Europe",
  "380": "Southern Europe",
  "724": "Southern Europe",
  "250": "Western Europe",
  "392": "Eastern Asia",
  "840": "North America",
  "764": "South-Eastern Asia",
};

const design = (key: string): StampDesign => ({
  code2: null,
  code3: null,
  frame: Number(key) % 6,
  ink: Number(key) % 5,
  motif: null,
  shape: "M20 30 L70 20 L85 60 L50 85 L25 65 Z",
});

type Leg = [countryKey: string, city: string, photos: number];

let next = 100;
function vacation(title: string, startDate: string, endDate: string | null, legs: Leg[], extra: Partial<VacationFact> = {}): VacationFact {
  const createdAt = extra.createdAt ?? LONG_AGO;
  const start = Date.parse(`${startDate}T10:00:00.000Z`);
  const photos: PhotoFact[] = legs.flatMap(([countryKey, city, n], leg) =>
    Array.from({ length: n }, (_, i) => ({
      id: id(next++),
      uploaderId: i % 3 === 0 ? "user-otto" : "user-ingrid",
      createdAt,
      takenAt: start + leg * DAY_MS + i * 60_000,
      located: true,
      countryKey,
      city,
      hasCaption: i === 0,
    })),
  );
  return {
    id: id(next++),
    title,
    startDate,
    endDate,
    place: legs[0]?.[1] ?? null,
    placeKey: legs[0]?.[0] ?? null,
    createdBy: "user-ingrid",
    createdAt,
    peopleCount: 3,
    complete: endDate !== null,
    photos,
    ...extra,
  };
}

function richFacts(): { ingrid: PersonFacts; otto: PersonFacts } {
  next = 100;
  const trips = [
    vacation("Summer in Skagen", "1998-07-04", "1998-07-11", [["208", "Skagen", 4]]),
    vacation("Lake Garda", "2012-07-14", "2012-07-28", [["380", "Garda", 9]]),
    vacation("Paris for a weekend", "2015-04-03", "2015-04-06", [["250", "Paris", 6]]),
    vacation("New York", "2017-10-14", "2017-10-21", [["840", "New York", 12]]),
    vacation("Back in Italy", "2019-06-01", "2019-06-15", [["250", "Nice", 3], ["380", "Genoa", 8]]),
    vacation("Japan", "2024-03-28", "2024-04-12", [["392", "Kyoto", 20]]),
    vacation("Christmas market", "2026-12-19", null, [["208", "Aarhus", 5]], {
      createdAt: FIXTURE_NOW - 2 * DAY_MS,
      createdBy: "user-otto",
    }),
    vacation("Thailand next spring", "2027-03-01", null, [], { placeKey: "764", place: "Krabi" }),
  ];
  const auto = (countryKey: string, year: number): VisitedFact => ({ countryKey, year, byHand: false, createdAt: LONG_AGO });
  const visited: VisitedFact[] = [
    auto("208", 1998),
    auto("380", 2012),
    auto("250", 2015),
    auto("840", 2017),
    auto("392", 2024),
    auto("764", 2027),
    { countryKey: "724", year: 2009, byHand: true, createdAt: LONG_AGO },
  ];
  const login = (user: string, extra: Partial<LoginFacts>): LoginFacts => ({
    userIds: [user],
    touched: trips,
    notes: [],
    pushSince: null,
    passkeySince: LONG_AGO,
    relatives: [],
    events: [],
    ...extra,
  });
  const at = (day: string) => Date.parse(`${day}T18:00:00.000Z`);
  const event = (kind: NonNullable<LoginFacts["events"]>[number]["kind"], key: string, day: string) => ({ kind, key, day, createdAt: at(day) });
  const ingrid = login("user-ingrid", {
    pushSince: LONG_AGO,
    relatives: [LONG_AGO],
    notes: trips.slice(0, 5).map((t) => ({ tripId: t.id, photoId: t.photos[0].id, createdAt: at("2026-12-08") })),
    events: [
      ...["2026-12-01", "2026-12-02", "2026-12-08", "2026-12-15", "2026-12-22", "2026-12-23"].map((d) => event("app_open", d, d)),
      event("notification_open", "fixture-note-1", "2026-12-08"),
      event("slideshow_finished", "2026-12-14", "2026-12-15"),
      event("map_opened", "once", "2026-12-02"),
      event("postcard_turned", "once", "2026-12-08"),
      event("vacation_view", trips[6].id, "2026-12-23"),
    ],
  });
  return {
    ingrid: { personId: INGRID.id, visited, vacations: trips, login: ingrid },
    otto: { personId: OTTO.id, visited, vacations: trips.slice(1), login: login("user-otto", {}) },
  };
}

export const richPassport = (): PassportView => {
  const { ingrid, otto } = richFacts();
  return buildPassportView({
    person: { ...INGRID, familyName: "The Example family" },
    isOwn: true,
    showLines: true,
    viewerPersonId: INGRID.id,
    rankingPeople: [INGRID, OTTO, NEWCOMER],
    facts: new Map([
      [INGRID.id, ingrid],
      [OTTO.id, otto],
      [NEWCOMER.id, { personId: NEWCOMER.id, visited: [], vacations: [], login: null }],
    ]),
    visible: "all",
    now: FIXTURE_NOW,
    designOf: design,
    regionOf: (key) => REGIONS[key] ?? null,
  });
};

export const emptyPassport = (): PassportView =>
  buildPassportView({
    person: { ...NEWCOMER, familyName: null },
    isOwn: true,
    showLines: true,
    viewerPersonId: NEWCOMER.id,
    rankingPeople: [NEWCOMER],
    facts: new Map([
      [
        NEWCOMER.id,
        {
          personId: NEWCOMER.id,
          visited: [],
          vacations: [],
          login: { userIds: ["user-nora"], touched: [], notes: [], pushSince: null, passkeySince: null, relatives: [], events: [] },
        },
      ],
    ]),
    visible: new Set(),
    now: FIXTURE_NOW,
    designOf: design,
    regionOf: () => null,
  });
