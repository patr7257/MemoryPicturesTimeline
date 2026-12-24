import { describe, expect, it } from "vitest";

import { isMissingTable, parseXpReport, recordXpEvent, type EventTrip, type NewXpEvent, type XpReport } from "./events";

const TRIP = "11111111-1111-4111-8111-111111111111";
const HIDDEN = "22222222-2222-4222-8222-222222222222";
const viewer = { userId: "me" };
const NOON = Date.parse("2026-12-24T12:00:00.000Z");

function fakeStore(trip: Partial<EventTrip> = {}) {
  const rows: NewXpEvent[] = [];
  return {
    rows,
    visibleTrip: async (id: string) => (id === TRIP ? { id, startDate: "2020-05-01", createdBy: "someone", ...trip } : null),
    countOnDay: async (kind: string, day: string) => rows.filter((r) => r.kind === kind && r.day === day).length,
    insert: async (add: readonly NewXpEvent[]) => {
      for (const r of add) if (!rows.some((x) => x.kind === r.kind && x.key === r.key)) rows.push(r);
    },
  };
}
const report = (kind: XpReport["kind"], extra: Partial<XpReport> = {}): XpReport => ({ kind, tripId: null, push: null, ...extra });

describe("parseXpReport", () => {
  it("accepts known kinds and keeps only what they need", () => {
    expect(parseXpReport({ kind: "app_open", tripId: TRIP, xp: 9999 })).toEqual(report("app_open"));
    expect(parseXpReport({ kind: "vacation_view", tripId: TRIP })).toEqual(report("vacation_view", { tripId: TRIP }));
    expect(parseXpReport({ kind: "notification_open", push: "abcd-1234" })).toEqual(report("notification_open", { push: "abcd-1234" }));
  });

  it("refuses everything else", () => {
    for (const raw of [
      null,
      "app_open",
      {},
      { kind: "toString" },
      { kind: "on_this_day" },
      { kind: "vacation_view" },
      { kind: "vacation_view", tripId: "1 or 1=1" },
      { kind: "notification_open" },
      { kind: "notification_open", push: "x".repeat(41) },
      { kind: "notification_open", push: ["abcd-1234"] },
    ]) {
      expect(parseXpReport(raw)).toBeNull();
    }
  });
});

describe("recordXpEvent", () => {
  it("is idempotent", async () => {
    const store = fakeStore();
    for (const kind of ["app_open", "slideshow_finished", "map_opened"] as const) {
      await recordXpEvent(store, viewer, report(kind), NOON);
      await recordXpEvent(store, viewer, report(kind), NOON);
    }
    expect(store.rows).toEqual([
      { kind: "app_open", key: "2026-12-24", day: "2026-12-24" },
      { kind: "slideshow_finished", key: "2026-12-21", day: "2026-12-24" },
      { kind: "map_opened", key: "once", day: "2026-12-24" },
    ]);
  });

  it("uses the Copenhagen day", async () => {
    const store = fakeStore();
    await recordXpEvent(store, viewer, report("app_open"), Date.parse("2026-12-24T23:30:00.000Z"));
    expect(store.rows[0].day).toBe("2026-12-25");
  });

  it("writes nothing about a vacation the viewer may not see", async () => {
    const store = fakeStore();
    for (const kind of ["vacation_view", "vacation_shared"] as const) {
      expect(await recordXpEvent(store, viewer, report(kind, { tripId: HIDDEN }), NOON)).toBe("not_found");
    }
    expect(store.rows).toEqual([]);
  });

  it("counts a first view only of someone else's vacation that has begun", async () => {
    const view = async (trip: Partial<EventTrip>) => {
      const store = fakeStore(trip);
      await recordXpEvent(store, viewer, report("vacation_view", { tripId: TRIP }), NOON);
      return store.rows.map((r) => `${r.kind}:${r.key}`);
    };
    expect(await view({})).toEqual([`vacation_view:${TRIP}`]);
    expect(await view({ createdBy: "me" })).toEqual([]);
    expect(await view({ startDate: "2027-01-01" })).toEqual([]);
    // On its date, years later, also your own.
    expect(await view({ createdBy: "me", startDate: "2019-12-24" })).toEqual(["on_this_day:2026-12-24"]);
    expect(await view({ createdBy: "me", startDate: "2026-12-24" })).toEqual([]);
  });

  it("stores two notifications a day, a reload of the same one once", async () => {
    const store = fakeStore();
    for (const push of ["aaaa-0001", "aaaa-0001", "aaaa-0002", "aaaa-0003"]) {
      await recordXpEvent(store, viewer, report("notification_open", { push }), NOON);
    }
    expect(store.rows.map((r) => r.key)).toEqual(["aaaa-0001", "aaaa-0002"]);
  });
});

describe("isMissingTable", () => {
  it("knows the Postgres code, also wrapped, and nothing else", () => {
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable(new Error("Failed query", { cause: { code: "42P01" } }))).toBe(true);
    expect(isMissingTable({ code: "23505" })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
});
