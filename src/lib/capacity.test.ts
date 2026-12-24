import { describe, expect, it } from "vitest";

import {
  addMonths,
  axisTicks,
  capacityWarnings,
  formatCost,
  FREE_STORAGE_BYTES,
  lastMonths,
  monthlyPace,
  monthOf,
  project,
  promisedBytes,
  r2MonthlyUsd,
  r2Rate,
  whenReached,
  type CapacityFacts,
  type MonthRow,
} from "./capacity";
import { DATABASE_LIMIT_BYTES, GB, PLANS } from "./plans";

const now = new Date("2026-12-24T12:00:00Z");
const row = (month: string, gb: number, photos = 10): MonthRow => ({ month, photos, bytes: gb * GB });

describe("months", () => {
  it("uses the Copenhagen month and crosses years", () => {
    expect(monthOf(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01");
    expect(monthOf(new Date("2026-06-30T21:30:00Z"))).toBe("2026-06");
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });

  it("fills gaps and carries older months into the total", () => {
    const m = lastMonths([row("2024-05", 1), row("2026-10", 2), row("2026-12", 0.5)], now, 3);
    expect(m.map((x) => [x.month, x.bytes / GB, x.totalBytes / GB])).toEqual([
      ["2026-10", 2, 3],
      ["2026-11", 0, 3],
      ["2026-12", 0.5, 3.5],
    ]);
  });
});

describe("monthlyPace", () => {
  it("averages the last three full months, without the running one", () => {
    const p = monthlyPace([row("2026-08", 50), row("2026-09", 1), row("2026-10", 2), row("2026-11", 3), row("2026-12", 90)], now);
    expect(p).toEqual({ bytesPerMonth: 2 * GB, photosPerMonth: 10, months: 3 });
  });

  it("counts a month without uploads as zero", () => {
    expect(monthlyPace([row("2026-09", 3), row("2026-11", 3)], now)?.bytesPerMonth).toBe(2 * GB);
  });

  it("says nothing with less than two full months", () => {
    expect(monthlyPace([], now)).toBeNull();
    expect(monthlyPace([row("2026-12", 3)], now)).toBeNull();
    expect(monthlyPace([row("2026-11", 3), row("2026-12", 3)], now)).toBeNull();
    expect(monthlyPace([row("2026-10", 4), row("2026-11", 2)], now)).toEqual({ bytesPerMonth: 3 * GB, photosPerMonth: 10, months: 2 });
  });
});

describe("whenReached", () => {
  const pace = (gb: number) => ({ bytesPerMonth: gb * GB, photosPerMonth: 1, months: 3 });
  it("names the month", () => {
    expect(whenReached(3 * GB, 10 * GB, pace(1), now)).toEqual({ state: "month", month: "2027-07" });
    expect(whenReached(3 * GB, 10 * GB, pace(2), now)).toEqual({ state: "month", month: "2027-04" });
  });
  it("is honest about the rest", () => {
    expect(whenReached(10 * GB, 10 * GB, null, now).state).toBe("passed");
    expect(whenReached(3 * GB, 10 * GB, null, now).state).toBe("unknown");
    expect(whenReached(3 * GB, 10 * GB, pace(0), now).state).toBe("far");
    expect(whenReached(3 * GB, 10 * GB, pace(0.01), now).state).toBe("far");
  });
});

describe("cost", () => {
  it("is nothing inside the free storage", () => {
    expect(r2MonthlyUsd(3276 * 1024 ** 2, "2026-12")).toBe(0);
    expect(r2MonthlyUsd(FREE_STORAGE_BYTES, "2026-12")).toBe(0);
  });
  it("bills whole gigabytes past it", () => {
    expect(r2MonthlyUsd(10 * GB + 1, "2026-12")).toBeCloseTo(0.015, 6);
    expect(r2MonthlyUsd(110 * GB, "2026-12")).toBeCloseTo(1.5, 6);
  });
  it("follows the price rise, from the first whole month", () => {
    expect(r2Rate("2027-03")).toBe(0.015);
    expect(r2Rate("2027-04")).toBe(0.0185);
  });
  it("reads as kroner", () => {
    expect(formatCost(0)).toBe("0 kr");
    expect(formatCost(0.1)).toBe("less than 1 kr");
    expect(formatCost(1.5)).toBe("about 11 kr");
  });
  it("sums what the plans promise", () => {
    expect(promisedBytes(["founder", "free"])).toBe((PLANS.max.storageBytes as number) + (PLANS.free.storageBytes as number));
  });
});

describe("project", () => {
  it("adds the pace and prices each month at its own rate", () => {
    const [three, twelve] = project(3 * GB, 100, { bytesPerMonth: 2 * GB, photosPerMonth: 10, months: 3 }, now, [3, 12]);
    expect(three).toEqual({ inMonths: 3, month: "2027-03", bytes: 9 * GB, photos: 130, usd: 0 });
    expect(twelve.bytes).toBe(27 * GB);
    expect(twelve.usd).toBeCloseTo(17 * 0.0185, 6);
  });
});

describe("axisTicks", () => {
  it("reaches the largest value with clean steps", () => {
    expect(axisTicks(10 * GB, GB).map((t) => t / GB)).toEqual([0, 5, 10]);
    expect(axisTicks(3.2 * GB, GB).map((t) => t / GB)).toEqual([0, 1, 2, 3, 4]);
    expect(axisTicks(1234)).toEqual([0, 500, 1000, 1500]);
    expect(axisTicks(0)).toEqual([0, 1]);
  });
});

describe("capacityWarnings", () => {
  const facts = (over: Partial<CapacityFacts> = {}): CapacityFacts => ({ totalBytes: 0, databaseBytes: 0, families: [], ...over });
  const keys = (f: Partial<CapacityFacts>) => capacityWarnings(facts(f)).map((w) => w.key);

  it("is quiet below 80%", () => {
    const families = [{ id: "a", name: "Holm", planId: "free", usedBytes: 1.59 * GB }];
    expect(keys({ totalBytes: 7.9 * GB, databaseBytes: 0.79 * DATABASE_LIMIT_BYTES, families })).toEqual([]);
  });

  it("speaks up from 80%, and with another key once full", () => {
    expect(keys({ totalBytes: 8 * GB })).toEqual(["r2-free"]);
    expect(keys({ totalBytes: 10 * GB })).toEqual(["r2-paid"]);
    expect(keys({ databaseBytes: 0.8 * DATABASE_LIMIT_BYTES })).toEqual(["database"]);
    expect(keys({ databaseBytes: DATABASE_LIMIT_BYTES })).toEqual(["database-full"]);
  });

  it("lists families, the fullest first, founder at the size of max", () => {
    const max = PLANS.max.storageBytes as number;
    const families = [
      { id: "a", name: "Holm", planId: "founder", usedBytes: 0.85 * max },
      { id: "b", name: "Berg", planId: "free", usedBytes: 2 * GB },
      { id: "c", name: "Lund", planId: "plus", usedBytes: GB },
    ];
    expect(keys({ families })).toEqual(["family-full:b", "family:a"]);
  });

  it("repeats weekly, except for being past the free storage", () => {
    expect(capacityWarnings(facts({ totalBytes: 20 * GB }))[0].repeat).toBe("once");
    expect(capacityWarnings(facts({ databaseBytes: DATABASE_LIMIT_BYTES }))[0].repeat).toBe("weekly");
  });
});
