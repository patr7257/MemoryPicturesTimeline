import { describe, expect, it } from "vitest";

import { COUNTRIES, countryByKey } from "../country-catalog";
import type { PersonFacts, VacationFact } from "./facts";
import { rankFor } from "./ranks";
import { event, LONG_AGO, login, NOW, person, photosIn, trip, visited } from "./test-facts";
import { repeatingXp, totalXp, XP_RULES, xpLines } from "./xp";

// 25 made-up regions: enough to test the counting, the real ones are data.
const regionOf = (key: string) => `region-${COUNTRIES.findIndex((c) => c.key === key) % 25}`;
const total = (facts: PersonFacts) => totalXp(xpLines(facts, NOW, regionOf));
const lineOf = (facts: PersonFacts, rule: string, regions = regionOf) => xpLines(facts, NOW, regions).find((l) => l.rule === rule)?.xp;

const inContinents = (names: string[], n: number) => {
  const lists = names.map((name) => COUNTRIES.filter((c) => c.continent === name).map((c) => c.key));
  return Array.from({ length: n }, (_, i) => lists[i % lists.length][Math.floor(i / lists.length)]);
};

// The large history of the spec: 23 countries, 4 continents, 9 regions, 69
// vacations, 20 returns, 50 group trips, 3 decades, 979 photos, 200 notes, 30
// complete vacations, both one-offs and 3 relatives.
function largeHistory(): { facts: PersonFacts; regions: (key: string) => string } {
  const keys = inContinents(["Europe", "Asia", "Africa", "North America"], 23);
  const vacations: VacationFact[] = [];
  for (let i = 0; i < 69; i++) {
    const year = 2004 + (i % 23);
    // Round 0: each country once. Round 1: 20 of them again, another year.
    const country = i < 23 ? i : i < 43 ? (i - 23 + 1) % 23 : i % 23;
    const photos = photosIn(keys[country], i < 68 ? 14 : 27);
    vacations.push(
      trip(`t${i}`, `${year}-0${1 + Math.floor(i / 23)}-10`, photos, { peopleCount: i < 50 ? 3 : 2, complete: i < 30 }),
    );
  }
  const notes = Array.from({ length: 200 }, (_, i) => ({ tripId: `t${i % 69}`, photoId: null, createdAt: LONG_AGO }));
  return {
    facts: person({
      visited: keys.map((k) => visited(k, 2004)),
      vacations,
      login: login({ touched: vacations, notes, pushSince: LONG_AGO, passkeySince: LONG_AGO, relatives: [LONG_AGO, LONG_AGO, LONG_AGO] }),
    }),
    regions: (key) => `r${keys.indexOf(key) % 9}`,
  };
}

describe("the profiles of the design", () => {
  it("a large history: 8,900 for travel, 13,558 in all, Navigator", () => {
    const { facts, regions } = largeHistory();
    const lines = xpLines(facts, NOW, regions);
    expect(Object.fromEntries(lines.filter((l) => l.group === "travel").map((l) => [l.rule, l.xp]))).toEqual({
      country_seen: 2300,
      country_marked: 0,
      continent: 1200,
      region: 450,
      vacation: 3450,
      come_back: 500,
      group: 500,
      decade: 200,
      milestone: 300,
    });
    expect(totalXp(lines.filter((l) => l.group === "memories"))).toBe(4658);
    expect(totalXp(lines)).toBe(13_558);
    expect(rankFor(13_558).name).toBe("Navigator");
  });

  it("the same travel without a login: 8,900, Pathfinder, travel lines only", () => {
    const { facts, regions } = largeHistory();
    const lines = xpLines({ ...facts, login: null }, NOW, regions);
    expect(totalXp(lines)).toBe(8900);
    expect(rankFor(8900).name).toBe("Pathfinder");
    expect(lines.every((l) => l.group === "travel")).toBe(true);
  });

  it("a new user: 510 after one vacation abroad, 750 once it is complete with both one-offs", () => {
    const first = trip("t", "2026-07-01", photosIn("380", 5));
    const base = { visited: [visited("380", 2026)] };
    expect(total(person({ ...base, vacations: [first], login: login({ touched: [first] }) }))).toBe(510);
    const done = { ...first, complete: true };
    const all = login({ touched: [done], pushSince: LONG_AGO, passkeySince: LONG_AGO });
    expect(total(person({ ...base, vacations: [done], login: all }))).toBe(750);
    expect(rankFor(510).name).toBe("Day Tripper");
    expect(rankFor(750).name).toBe("Weekender");
  });

  it("marking every country by hand stops at 5,850, below Pathfinder", () => {
    const xp = total(person({ visited: COUNTRIES.map((c) => visited(c.key, 2000, true)) }));
    expect(xp).toBe(5850);
    expect(rankFor(xp).name).toBe("Voyager");
  });
});

describe("caps and counting", () => {
  it("counts 12 vacations with photos per calendar year", () => {
    const vacations = Array.from({ length: 14 }, (_, i) => trip(`t${i}`, "2020-01-05", photosIn(null, 1)));
    vacations.push(trip("other-year", "2021-01-05", photosIn(null, 1)), trip("empty", "2022-01-05", []));
    expect(lineOf(person({ vacations }), "vacation")).toBe(13 * 50);
  });

  it("counts at most 4 later years per country, a second trip the same year not", () => {
    const years = [2010, 2010, 2011, 2012, 2013, 2014, 2015];
    const vacations = years.map((y, i) => trip(`t${i}`, `${y}-05-0${i + 1}`, photosIn("380", 1)));
    const at = (n: number) => lineOf(person({ visited: [visited("380")], vacations: vacations.slice(0, n) }), "come_back");
    expect([at(2), at(3), at(7)]).toEqual([0, 25, 100]);
  });

  it("no XP from a vacation that has not begun, in any group", () => {
    const later = trip("later", "2027-02-01", photosIn("380", 9, { hasCaption: true }), { complete: true, peopleCount: 5 });
    const facts = person({
      visited: [visited("380", 2027)],
      vacations: [later],
      login: login({ touched: [later], notes: [{ tripId: "later", photoId: null, createdAt: LONG_AGO }] }),
    });
    expect(total(facts)).toBe(0);
  });

  it("an empty vacation in an invented year is no travel decade", () => {
    const vacations = [trip("a", "2020-01-01", photosIn(null, 1)), trip("b", "1950-01-01", []), trip("c", "1999-01-01", photosIn(null, 1))];
    expect(lineOf(person({ vacations }), "decade")).toBe(100);
  });

  it("caps photos and notes per vacation; a caption counts for the uploader", () => {
    const own = photosIn(null, 60, { hasCaption: true });
    const others = photosIn(null, 5, { uploaderId: "someone", hasCaption: true });
    const big = trip("big", "2020-01-01", [...own, ...others]);
    const small = trip("small", "2020-02-01", others);
    const facts = person({ login: login({ touched: [big, small], notes: [{ tripId: "small", photoId: null, createdAt: LONG_AGO }] }) });
    expect(lineOf(facts, "photo")).toBe(100);
    expect(lineOf(facts, "note")).toBe(55);
  });

  it("a complete vacation counts for its creator, relatives up to 5", () => {
    const touched = [trip("a", "2020-01-01", [], { complete: true }), trip("b", "2020-01-01", [], { complete: true, createdBy: "someone" })];
    const facts = person({ login: login({ touched, relatives: Array(7).fill(LONG_AGO) }) });
    expect(lineOf(facts, "complete")).toBe(40);
    expect(lineOf(facts, "relative")).toBe(500);
  });

  it("knows a continent for every country it counts", () => {
    for (const c of COUNTRIES) expect(countryByKey(c.key)?.continent).toBeTruthy();
  });
});

describe("using the app", () => {
  const week = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];

  it("two notifications a day, one visit a day, one slideshow a week", () => {
    const xp = repeatingXp([
      event("notification_open", "a", week[0]),
      event("notification_open", "b", week[0]),
      event("notification_open", "c", week[0]),
      event("app_open", week[0], week[0]),
      event("slideshow_finished", week[0], week[1]),
    ]);
    expect(xp).toMatchObject({ notification_open: 20, app_open: 2, slideshow: 15 });
  });

  it("gives at most 50 a week together, Monday to Sunday", () => {
    const busy = (days: string[]) =>
      days.flatMap((d) => [
        event("notification_open", `${d}-1`, d),
        event("notification_open", `${d}-2`, d),
        event("app_open", d, d),
        event("on_this_day", d, d),
      ]);
    const sum = (days: string[]) => Object.values(repeatingXp(busy(days))).reduce((a, b) => a + b, 0);
    expect(sum(week)).toBe(XP_RULES.weeklyCap);
    expect(sum([...week, "2026-12-21"])).toBe(XP_RULES.weeklyCap + 27);
  });

  it("four active weeks in a row give 40, a gap starts over", () => {
    const open = (days: string[]) => repeatingXp(days.map((d) => event("app_open", d, d))).streak;
    expect(open(["2026-11-24", "2026-12-01", "2026-12-08"])).toBe(0);
    expect(open(["2026-11-24", "2026-12-01", "2026-12-08", "2026-12-15"])).toBe(40);
    expect(open(["2026-11-17", "2026-12-01", "2026-12-08", "2026-12-15"])).toBe(0);
    // Across the turn of the year.
    expect(open(["2025-12-16", "2025-12-23", "2025-12-30", "2026-01-06"])).toBe(40);
  });

  it("first views and discoveries are outside the weekly cap", () => {
    const events = [
      ...Array.from({ length: 12 }, (_, i) => event("vacation_view", `t${i}`, week[0])),
      event("map_opened", "once", week[0]),
      event("slideshow_finished", week[0], week[0]),
    ];
    const facts = person({ login: login({ events }) });
    expect(lineOf(facts, "vacation_view")).toBe(60);
    expect(lineOf(facts, "discovery")).toBe(50);
  });

  it("works without the events table", () => {
    const lines = xpLines(person({ login: login({ events: null, passkeySince: LONG_AGO }) }), NOW, regionOf);
    expect(totalXp(lines)).toBe(100);
  });
});
