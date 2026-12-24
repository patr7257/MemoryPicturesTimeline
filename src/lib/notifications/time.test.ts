import { describe, expect, it } from "vitest";

import { groupByAge, timeAgo } from "./time";

const NOW = Date.parse("2026-12-24T12:00:00.000Z");
const at = (iso: string) => Date.parse(iso);

describe("timeAgo", () => {
  it("says it in words", () => {
    expect(timeAgo(NOW - 20_000, NOW)).toBe("just now");
    expect(timeAgo(NOW + 90_000, NOW)).toBe("just now");
    expect(timeAgo(NOW - 60_000, NOW)).toBe("1 minute ago");
    expect(timeAgo(NOW - 59 * 60_000, NOW)).toBe("59 minutes ago");
    expect(timeAgo(NOW - 2 * 3_600_000, NOW)).toBe("2 hours ago");
    expect(timeAgo(at("2026-12-23T11:00:00.000Z"), NOW)).toBe("yesterday");
    expect(timeAgo(at("2026-12-21T12:00:00.000Z"), NOW)).toBe("3 days ago");
    expect(timeAgo(at("2026-12-01T12:00:00.000Z"), NOW)).toBe("1 Dec");
    expect(timeAgo(at("2025-12-01T12:00:00.000Z"), NOW)).toBe("1 Dec 2025");
  });
});

describe("groupByAge", () => {
  const labels = (iso: string) => groupByAge([{ at: at(iso) }], NOW).map((g) => g.label);
  it("splits at the Copenhagen midnight and after seven days", () => {
    // 23:30 UTC on the 23rd is already the 24th in Copenhagen.
    expect(labels("2026-12-23T23:30:00.000Z")).toEqual(["Today"]);
    expect(labels("2026-12-23T22:30:00.000Z")).toEqual(["This week"]);
    expect(labels("2026-12-18T12:00:00.000Z")).toEqual(["This week"]);
    expect(labels("2026-12-17T12:00:00.000Z")).toEqual(["Earlier"]);
  });
  it("leaves out empty groups and keeps the order", () => {
    const groups = groupByAge([{ at: NOW, n: 1 }, { at: NOW - 1, n: 2 }, { at: 0, n: 3 }], NOW);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.n)])).toEqual([["Today", [1, 2]], ["Earlier", [3]]]);
  });
});
