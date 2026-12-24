import { describe, expect, it } from "vitest";

import {
  byFullness,
  decidePlanChange,
  formatDayCopenhagen,
  lastWeeks,
  toFamilyView,
  weekStartCopenhagen,
  type FamilyRow,
} from "./admin-stats";
import { GB, PLANS } from "./plans";

const row = (over: Partial<FamilyRow> = {}): FamilyRow => ({
  id: "f1",
  name: "Hansen",
  planId: "free",
  people: 5,
  logins: 3,
  vacations: 10,
  photos: 100,
  usedBytes: 0,
  unmeasured: 0,
  lastUploadAt: null,
  ...over,
});

describe("toFamilyView", () => {
  it("gives the fraction of the limit for a free family at 1.9 of 2 GB", () => {
    const v = toFamilyView(row({ usedBytes: 1.9 * GB }));
    expect(v.limitBytes).toBe(2 * GB);
    expect(v.fraction).toBeCloseTo(0.95, 5);
    expect(v.overLimit).toBe(false);
  });

  it("flags a family above its limit and caps nothing", () => {
    const v = toFamilyView(row({ usedBytes: 3 * GB }));
    expect(v.overLimit).toBe(true);
    expect(v.fraction).toBeCloseTo(1.5, 5);
  });

  it("is full at the limit but not over it", () => {
    const v = toFamilyView(row({ usedBytes: 2 * GB }));
    expect(v.full).toBe(true);
    expect(v.overLimit).toBe(false);
    expect(toFamilyView(row({ usedBytes: 2 * GB - 1 })).full).toBe(false);
    expect(toFamilyView(row({ planId: "founder", usedBytes: 40 * GB })).full).toBe(false);
  });

  it("measures founder against the size of max", () => {
    const v = toFamilyView(row({ planId: "founder", usedBytes: 40 * GB }));
    expect(v.limitBytes).toBe(PLANS.max.storageBytes);
    expect(v.fraction).toBeCloseTo((40 * GB) / (PLANS.max.storageBytes as number), 6);
    expect(v.overLimit).toBe(false);
  });

  it("flags more people or vacations than the plan holds, not exactly as many", () => {
    for (const { id: planId, maxPeople, maxVacations } of Object.values(PLANS)) {
      const at = toFamilyView(row({ planId, people: maxPeople, vacations: maxVacations }));
      const above = toFamilyView(row({ planId, people: maxPeople + 1, vacations: maxVacations + 1 }));
      expect([at.overPeople, at.overVacations], planId).toEqual([false, false]);
      expect([above.overPeople, above.overVacations], planId).toEqual([true, true]);
    }
  });
});

describe("decidePlanChange", () => {
  const small = { people: 1, vacations: 1 };

  it("moves a family with too many people and vacations down, and says so", () => {
    const family = { planId: "max", usedBytes: 0, unmeasured: 0 } as const;
    expect(decidePlanChange({ ...family, people: 7, vacations: 51 }, "plus")).toEqual({
      ok: true,
      warning:
        "Plus allows 5 people and this family has 7, 50 vacations and this family has 51. Everything stays and can be seen, but no more can be added.",
    });
    expect(decidePlanChange({ ...family, people: 5, vacations: 50 }, "plus")).toEqual({ ok: true, warning: null });
  });

  it("refuses leaving founder while photos are unmeasured", () => {
    expect(decidePlanChange({ ...small, planId: "founder", usedBytes: 0, unmeasured: 3 }, "free")).toEqual({
      ok: false,
      error: "Measure this family's photos first (pnpm backfill:photo-bytes)",
    });
  });

  it("allows a plan below usage with a warning naming plan and usage", () => {
    const r = decidePlanChange({ ...small, planId: "plus", usedBytes: 3 * GB, unmeasured: 0 }, "free");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.warning).toContain("Free");
      expect(r.warning).toContain("3 GB");
    }
  });

  it("allows the same plan with no warning", () => {
    expect(decidePlanChange({ ...small, planId: "free", usedBytes: 5 * GB, unmeasured: 2 }, "free")).toEqual({
      ok: true,
      warning: null,
    });
  });

  it("allows a plan above usage with no warning", () => {
    expect(decidePlanChange({ ...small, planId: "free", usedBytes: 1 * GB, unmeasured: 0 }, "plus")).toEqual({
      ok: true,
      warning: null,
    });
  });

  it("allows moving up to founder even with unmeasured photos", () => {
    expect(decidePlanChange({ ...small, planId: "free", usedBytes: 0, unmeasured: 3 }, "founder")).toEqual({
      ok: true,
      warning: null,
    });
  });
});

describe("byFullness", () => {
  it("sorts by the share of the plan used, not by size", () => {
    const rows = [
      row({ id: "big", planId: "max", usedBytes: 10 * GB }),
      row({ id: "small", planId: "free", usedBytes: 1.8 * GB }),
      row({ id: "none-b", name: "B" }),
      row({ id: "none-a", name: "A" }),
    ].map(toFamilyView);
    expect(byFullness(rows).map((f) => f.id)).toEqual(["small", "big", "none-a", "none-b"]);
  });
});

describe("weekStartCopenhagen", () => {
  it("is already Monday in Copenhagen at 23:30Z on Sunday in winter", () => {
    expect(weekStartCopenhagen(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
  });

  it("is still the previous week at 22:30Z on Sunday in winter", () => {
    expect(weekStartCopenhagen(new Date("2026-12-06T22:30:00Z"))).toBe("2026-11-30");
  });

  it("follows summer time (UTC+2)", () => {
    expect(weekStartCopenhagen(new Date("2026-06-28T22:30:00Z"))).toBe("2026-06-29");
    expect(weekStartCopenhagen(new Date("2026-06-28T21:30:00Z"))).toBe("2026-06-22");
  });

  it("maps a Monday to itself", () => {
    expect(weekStartCopenhagen(new Date("2026-12-07T10:00:00Z"))).toBe("2026-12-07");
  });
});

describe("daylight saving", () => {
  it("handles the autumn change on 2026-10-25", () => {
    expect(weekStartCopenhagen(new Date("2026-10-25T22:30:00Z"))).toBe("2026-10-19");
    expect(weekStartCopenhagen(new Date("2026-10-25T23:30:00Z"))).toBe("2026-10-26");
    expect(lastWeeks(new Date("2026-11-02T12:00:00Z"), 3)).toEqual(["2026-10-19", "2026-10-26", "2026-11-02"]);
  });

  it("handles the spring change on 2026-03-29", () => {
    expect(weekStartCopenhagen(new Date("2026-03-29T21:30:00Z"))).toBe("2026-03-23");
    expect(weekStartCopenhagen(new Date("2026-03-29T22:30:00Z"))).toBe("2026-03-30");
    expect(lastWeeks(new Date("2026-04-06T12:00:00Z"), 3)).toEqual(["2026-03-23", "2026-03-30", "2026-04-06"]);
  });
});

describe("lastWeeks", () => {
  it("returns 12 distinct Mondays ending with the current one", () => {
    const weeks = lastWeeks(new Date("2026-12-06T12:00:00Z"), 12);
    expect(weeks).toHaveLength(12);
    expect(new Set(weeks).size).toBe(12);
    expect(weeks[11]).toBe("2026-11-30");
    expect(weeks[10]).toBe("2026-11-23");
    expect(weeks[0]).toBe("2026-09-14");
  });

  it("crosses the year end", () => {
    const weeks = lastWeeks(new Date("2027-01-05T12:00:00Z"), 3);
    expect(weeks).toEqual(["2026-12-21", "2026-12-28", "2027-01-04"]);
  });
});

describe("formatDayCopenhagen", () => {
  it("uses the Copenhagen calendar day", () => {
    expect(formatDayCopenhagen(new Date("2026-12-06T23:30:00Z"))).toBe("7 Dec 2026");
  });
});
