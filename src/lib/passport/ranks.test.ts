import { describe, expect, it } from "vitest";

import { PERSON_PLANS, PLANS } from "../plans";
import { rankFor, rankProgress, RANKS } from "./ranks";

describe("ranks", () => {
  it("has ten, numbered from 1, each higher than the one before", () => {
    expect(RANKS).toHaveLength(10);
    RANKS.forEach((r, i) => {
      expect(r.level).toBe(i + 1);
      if (i > 0) expect(r.xpFrom).toBeGreaterThan(RANKS[i - 1].xpFrom);
    });
  });

  it("starts each rank at exactly its threshold", () => {
    for (const r of RANKS.slice(1)) {
      expect(rankFor(r.xpFrom)).toBe(r);
      expect(rankFor(r.xpFrom - 1).level).toBe(r.level - 1);
    }
    expect(rankFor(0).name).toBe("Daydreamer");
  });

  it("shares no name with a plan", () => {
    const plans = [...Object.values(PLANS), ...Object.values(PERSON_PLANS)].map((p) => p.name.toLowerCase());
    for (const r of RANKS) expect(plans).not.toContain(r.name.toLowerCase());
  });

  it("gives the way to the next rank, and a full bar at the top", () => {
    expect(rankProgress(500)).toMatchObject({ rank: { name: "Day Tripper" }, next: { name: "Weekender" }, xpToNext: 250, share: 0.5 });
    expect(rankProgress(30_000)).toMatchObject({ rank: { level: 10 }, next: null, xpToNext: 0, share: 1 });
  });
});
