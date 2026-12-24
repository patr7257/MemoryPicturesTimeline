import { describe, expect, it } from "vitest";

import { emptyPassport, richPassport } from "./fixture";
import type { PersonFacts } from "./facts";
import { event, LONG_AGO, login, ms, NOW, person, photosIn, trip, visited } from "./test-facts";
import { copenhagenDay, dayKey } from "../push/on-this-day";
import { addMonths, dayOf, monthStart, weekOf } from "./time";
import type { StampDesign } from "./types";
import { buildPassportView, type PassportInput } from "./view";

const design: StampDesign = { code2: null, code3: null, frame: 0, ink: 0, motif: null, shape: null };
const YESTERDAY = NOW - 86_400_000;
const EIGHT_DAYS_AGO = NOW - 8 * 86_400_000;

const view = (facts: PersonFacts, extra: Partial<PassportInput> = {}) =>
  buildPassportView({
    person: { id: facts.personId, name: "Ada", color: "#1e8526", familyName: null },
    isOwn: false,
    showLines: false,
    viewerPersonId: "viewer",
    rankingPeople: [{ id: facts.personId, name: "Ada", color: "#1e8526" }],
    facts: new Map([[facts.personId, facts]]),
    visible: "all",
    now: NOW,
    designOf: () => design,
    regionOf: () => "region",
    ...extra,
  });

describe("what leaves the server about a hidden vacation", () => {
  const hidden = trip("hidden-vacation-id", "2015-03-02", photosIn("380", 3, { city: "Hidden city", takenAt: ms("2015-03-04T10:00:00Z") }), {
    title: "Hidden title",
    place: "Hidden place",
    endDate: "2015-03-09",
    peopleCount: 4,
  });
  const again = { ...hidden, id: "hidden-vacation-2", startDate: "2017-04-05", endDate: null };
  const open = trip("open-vacation", "2020-06-01", photosIn("250", 1), { title: "Open title" });
  const facts = person({ visited: [visited("380", 2015), visited("250", 2020)], vacations: [hidden, again, open] });

  it("holds no title, place, id, exact date or count of returns", () => {
    const seen = view(facts, { visible: new Set(["open-vacation"]) });
    const text = JSON.stringify(seen);
    expect(text).toContain("Open title");
    for (const secret of ["idden", "2015-03", "2017", "photo-"]) expect(text).not.toContain(secret);
    expect(seen.stamps.map((s) => [s.countryKey, s.date, s.visit, s.trip?.id ?? null])).toEqual([
      ["380", { kind: "year", year: 2015 }, 1, null],
      ["250", { kind: "day", date: "2020-06-01" }, 1, "open-vacation"],
    ]);
    expect(seen.stats.vacations).toBe(1);
  });

  it("keeps the total the same for every viewer, without saying what it is made of", () => {
    const some = view(facts, { visible: new Set() });
    const all = view(facts);
    expect(some.progress).toEqual(all.progress);
    expect(some.ranking).toEqual(all.ranking);
    expect(some.xpLines).toBeNull();
    expect(some.challenges).toBeNull();
    expect(view(facts, { showLines: true }).xpLines).not.toBeNull();
  });
});

describe("weekXp", () => {
  const week = (facts: PersonFacts) => view(facts).ranking[0].weekXp;

  it("is what was added in the last seven days", () => {
    const old = trip("old", "2020-06-01", photosIn("250", 1));
    const added = trip("added", "2019-06-01", photosIn("250", 1), { createdAt: YESTERDAY });
    added.photos[0].createdAt = YESTERDAY;
    const facts = (vacations: (typeof old)[]) => person({ visited: [visited("250")], vacations });
    expect(week(facts([old]))).toBe(0);
    // The vacation (50), a second year in the country (25) and a second decade (100).
    expect(week(facts([old, added]))).toBe(175);
    expect(week(person({ visited: [visited("250", null, true, YESTERDAY)] }))).toBe(400);
    expect(week(person({ visited: [visited("250", null, true, EIGHT_DAYS_AGO)] }))).toBe(0);
  });

  it("counts activity, and a passkey added now", () => {
    const events = [event("map_opened", "once", "2026-12-23"), event("cast_connected", "once", "2026-12-01")];
    expect(week(person({ login: login({ events, passkeySince: YESTERDAY, pushSince: LONG_AGO }) }))).toBe(125);
  });
});

describe("the ranking", () => {
  it("is ordered by XP and marks the viewer", () => {
    const rows = richPassport().ranking;
    expect(rows.map((r) => r.xp)).toEqual(rows.map((r) => r.xp).toSorted((a, b) => b - a));
    expect(rows.filter((r) => r.isViewer).map((r) => r.name)).toEqual(["Ingrid Example"]);
  });

  it("holds 20 people with 70 vacations and 1000 photos without trouble", () => {
    const vacations = Array.from({ length: 70 }, (_, i) => trip(`t${i}`, `20${10 + (i % 16)}-05-01`, photosIn(i % 2 ? "250" : "380", 15)));
    const people = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: "#1e8526" as const }));
    const events = Array.from({ length: 28 }, (_, i) => event("app_open", `d${i}`, `2026-0${1 + (i % 9)}-1${i % 10}`));
    const facts = new Map(
      people.map((p) => [p.id, { personId: p.id, visited: [visited("250"), visited("380")], vacations, login: login({ touched: vacations, events }) }]),
    );
    const start = performance.now();
    const seen = view(facts.get("p0")!, { rankingPeople: people, facts });
    expect(seen.ranking).toHaveLength(20);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe("the fixtures", () => {
  it("the rich one shows every kind of stamp, plain JSON only", () => {
    const rich = richPassport();
    expect(new Set(rich.stamps.map((s) => s.date.kind))).toEqual(new Set(["day", "year"]));
    expect(Object.keys(rich.designs).sort()).toEqual([...new Set(rich.stamps.map((s) => s.countryKey))].sort());
    expect(rich.person.travellingSince).toBe(1998);
    expect(rich.challenges).toHaveLength(3);
    expect(JSON.parse(JSON.stringify(rich))).toEqual(rich);
    // The coming vacation gives nothing yet.
    expect(rich.stamps.some((s) => s.countryKey === "764")).toBe(false);
  });

  it("the empty one is a Daydreamer with every line still at 0", () => {
    const empty = emptyPassport();
    expect(empty).toMatchObject({ stamps: [], designs: {}, progress: { xp: 0, rank: { name: "Daydreamer" } }, person: { travellingSince: null } });
    expect(empty.xpLines?.length).toBeGreaterThan(10);
    expect(empty.xpLines?.every((l) => l.xp === 0)).toBe(true);
  });
});

describe("Copenhagen days, weeks and months", () => {
  it("days are the ones on this day uses", () => {
    for (const iso of ["2026-07-10T21:59:59Z", "2026-07-10T22:00:00Z", "2026-12-31T22:59:59Z", "2026-12-31T23:00:00Z"]) {
      expect(dayOf(ms(iso))).toBe(dayKey(copenhagenDay(new Date(iso))));
    }
  });
  it("weeks begin on Monday", () => {
    expect(["2026-12-20", "2026-12-21", "2027-01-01"].map(weekOf)).toEqual(["2026-12-14", "2026-12-21", "2026-12-28"]);
  });
  it("months begin at Copenhagen midnight, summer and winter", () => {
    expect(new Date(monthStart("2026-07")).toISOString()).toBe("2026-06-30T22:00:00.000Z");
    expect(new Date(monthStart("2026-12")).toISOString()).toBe("2026-11-30T23:00:00.000Z");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -12)).toBe("2025-01");
  });
});
