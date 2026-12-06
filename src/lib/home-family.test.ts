import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import {
  canPickHomeFamily,
  familyChangeAllowed,
  planHomeFamilies,
} from "./home-family";

const viewer = (over: Partial<Viewer> = {}): Viewer => ({
  userId: "u-1",
  email: "a@example.com",
  name: "A",
  role: "member",
  personId: "p-1",
  familyIds: [],
  ...over,
});

describe("canPickHomeFamily", () => {
  it("lets a member pick only their own family", () => {
    const v = viewer({ familyIds: ["a"] });
    expect(canPickHomeFamily(v, "a")).toBe(true);
    expect(canPickHomeFamily(v, "b")).toBe(false);
  });

  it("lets a super admin pick any family", () => {
    expect(canPickHomeFamily(viewer({ role: "super_admin" }), "b")).toBe(true);
  });

  it("lets a member with no families pick nothing", () => {
    expect(canPickHomeFamily(viewer(), "a")).toBe(false);
  });
});

describe("planHomeFamilies", () => {
  const fams = new Map<string, string[]>([
    ["p1", ["a"]],
    ["p2", ["a"]],
    ["p3", ["a", "b"]],
    ["p4", ["a", "b"]],
    ["p5", ["c"]],
    ["p6", []],
  ]);

  it("places a vacation whose people share exactly one family", () => {
    const plan = planHomeFamilies([{ tripId: "t1", personIds: ["p1", "p2"] }], fams);
    expect(plan.place).toEqual([{ tripId: "t1", familyId: "a" }]);
    expect(plan.unclear).toEqual([]);
  });

  it("flags several shared families", () => {
    const plan = planHomeFamilies([{ tripId: "t2", personIds: ["p3", "p4"] }], fams);
    expect(plan.place).toEqual([]);
    expect(plan.unclear).toEqual([{ tripId: "t2", reason: "several shared families" }]);
  });

  it("flags people with no common family", () => {
    const plan = planHomeFamilies([{ tripId: "t3", personIds: ["p1", "p5"] }], fams);
    expect(plan.unclear).toEqual([{ tripId: "t3", reason: "no shared family" }]);
  });

  it("flags a tagged person who is in no family, or is unknown", () => {
    const plan = planHomeFamilies(
      [
        { tripId: "t4", personIds: ["p6"] },
        { tripId: "t5", personIds: ["p1", "ghost"] },
      ],
      fams,
    );
    expect(plan.unclear).toEqual([
      { tripId: "t4", reason: "no shared family" },
      { tripId: "t5", reason: "no shared family" },
    ]);
  });

  it("flags a vacation with no tagged people", () => {
    const plan = planHomeFamilies([{ tripId: "t6", personIds: [] }], fams);
    expect(plan.unclear).toEqual([{ tripId: "t6", reason: "no people" }]);
  });
});

describe("familyChangeAllowed", () => {
  const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `p${i + from}`);

  it("refuses 8 to 9", () => {
    expect(familyChangeAllowed(ids(8), ids(9))).toBe(false);
  });

  it("allows 7 to 8", () => {
    expect(familyChangeAllowed(ids(7), ids(8))).toBe(true);
  });

  it("allows 10 to 9", () => {
    expect(familyChangeAllowed(ids(10), ids(9))).toBe(true);
  });

  it("refuses 10 to 10 with one swapped", () => {
    const next = [...ids(9), "new"];
    expect(familyChangeAllowed(ids(10), next)).toBe(false);
  });

  it("allows 10 to 10 unchanged", () => {
    expect(familyChangeAllowed(ids(10), ids(10))).toBe(true);
  });

  it("honours a custom max", () => {
    expect(familyChangeAllowed(ids(2), ids(3), 2)).toBe(false);
  });
});
