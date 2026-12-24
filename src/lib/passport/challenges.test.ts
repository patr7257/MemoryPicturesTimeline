import { describe, expect, it } from "vitest";

import { challengesFor, finishedChallenges } from "./challenges";
import type { PersonFacts } from "./facts";
import { event, login, ms, NOW, person, photosIn, trip } from "./test-facts";

const vacations = Array.from({ length: 6 }, (_, i) =>
  trip(`t${i}`, `201${i}-12-28`, photosIn(null, 12, i % 2 ? { uploaderId: "someone" } : {}), { createdBy: i % 2 ? "someone" : "me" }),
);
const active = (extra = {}) =>
  person({ vacations, login: login({ touched: vacations, events: [event("app_open", "2026-11-30", "2026-11-30")], ...extra }) });
const keys = (facts: PersonFacts, month = "2026-12") => challengesFor(facts, month, NOW).map((c) => c.key);

describe("the monthly pick", () => {
  it("is three, the same every time, and differs between months and people", () => {
    const picked = keys(active());
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    expect(keys(active())).toEqual(picked);
    expect(keys(active(), "2027-01").map((k) => k.slice(8))).not.toEqual(picked.map((k) => k.slice(8)));
    const picks = Array.from({ length: 12 }, (_, i) => keys({ ...active(), personId: `person-${i}` }).join());
    expect(new Set(picks).size).toBeGreaterThan(1);
  });

  it("does not change by what is done during the month", () => {
    const before = keys(active());
    const notes = vacations.map((t) => ({ tripId: t.id, photoId: t.photos[0].id, createdAt: ms("2026-12-05T10:00:00Z") }));
    const events = [
      event("app_open", "2026-11-30", "2026-11-30"),
      ...vacations.map((t) => event("vacation_view", t.id, "2026-12-06")),
    ];
    const more = [...vacations, trip("new", "2026-12-07", photosIn(null, 80, { createdAt: ms("2026-12-08T10:00:00Z") }), { createdAt: ms("2026-12-08T10:00:00Z") })];
    const after = { ...active({ notes, events, touched: more }), vacations: more };
    expect(keys(after)).toEqual(before);
  });

  it("holds only what the person can do: without a vacation, being active", () => {
    expect(keys(person({ login: login({ events: [event("app_open", "2026-12-01", "2026-12-01")] }) }))).toEqual(["2026-12:active_days"]);
    // Three days left of the month: eight days cannot be reached.
    const late = person({ login: login({ events: [event("app_open", "2026-12-29", "2026-12-29")] }) });
    expect(challengesFor(late, "2026-12", ms("2026-12-29T12:00:00Z"))).toEqual([]);
  });

  it("is empty without a login and before the events table exists", () => {
    expect(challengesFor(person({ vacations }), "2026-12", NOW)).toEqual([]);
    expect(challengesFor(active({ events: null }), "2026-12", NOW)).toEqual([]);
  });
});

describe("finished challenges", () => {
  const opened = (days: string[]) => days.map((d) => event("app_open", d, d));
  const alone = (days: string[]) => finishedChallenges(person({ login: login({ events: opened(days) }) }), NOW);
  const november = ["02", "03", "04", "05", "09", "10", "11", "12"].map((d) => `2026-11-${d}`);

  it("counts a past month, and only when the goal was met", () => {
    expect(alone(november)).toBe(1);
    expect(alone(november.slice(1))).toBe(0);
  });

  it("belongs to the Copenhagen month", () => {
    // 23:30 UTC on 31 October is already November in Copenhagen (UTC+1).
    const late = { kind: "app_open" as const, key: "2026-11-01", day: "2026-11-01", createdAt: ms("2026-10-31T23:30:00Z") };
    const facts = person({ login: login({ events: [late, ...opened(november.slice(1))] }) });
    expect(finishedChallenges(facts, NOW)).toBe(1);
  });

  it("counts nothing from before the first event", () => {
    const early = vacations.map((t) => ({ tripId: t.id, photoId: t.photos[0].id, createdAt: ms("2025-06-01T10:00:00Z") }));
    expect(finishedChallenges(active({ notes: early }), NOW)).toBe(0);
    expect(finishedChallenges(active({ notes: early, events: [] }), NOW)).toBe(0);
  });
});
