import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import {
  FAMILY_FULL,
  FAMILY_HAS_VACATIONS,
  NOT_YOUR_FAMILY,
  NO_FAMILY,
  canPickHomeFamily,
  decideHomeFamily,
  familiesOverCap,
  canMoveHomeFamily,
  familyChangeAllowed,
  homeFamilyLabel,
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

describe("homeFamilyLabel", () => {
  const fam = { id: "a", name: "Hansen" };
  it("shows the name to a member of the family", () => {
    expect(homeFamilyLabel(viewer({ familyIds: ["a"] }), fam)).toEqual({ kind: "own", id: "a", name: "Hansen" });
  });
  it("hides the name from a member outside the family", () => {
    const label = homeFamilyLabel(viewer({ familyIds: ["b"] }), fam);
    expect(label).toEqual({ kind: "other" });
    expect(JSON.stringify(label)).not.toContain("Hansen");
  });
  it("shows the name to a super admin", () => {
    expect(homeFamilyLabel(viewer({ role: "super_admin" }), fam)).toEqual({ kind: "own", id: "a", name: "Hansen" });
  });
  it("is none without a home family", () => {
    expect(homeFamilyLabel(viewer({ familyIds: ["a"] }), null)).toEqual({ kind: "none" });
  });
});

describe("canMoveHomeFamily", () => {
  it("allows anyone while the vacation has no home family", () => {
    expect(canMoveHomeFamily(viewer(), null)).toBe(true);
  });
  it("allows a member of the current home family", () => {
    expect(canMoveHomeFamily(viewer({ familyIds: ["a", "b"] }), "a")).toBe(true);
  });
  it("refuses a member outside the current home family", () => {
    expect(canMoveHomeFamily(viewer({ familyIds: ["b"] }), "a")).toBe(false);
  });
  it("allows a super admin whatever the home family", () => {
    expect(canMoveHomeFamily(viewer({ role: "super_admin" }), "a")).toBe(true);
  });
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

describe("decideHomeFamily", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";

  it("accepts one of the member's own families", () => {
    expect(decideHomeFamily(viewer({ familyIds: [A] }), A, true)).toEqual({ ok: true, familyId: A });
  });

  it("gives a member with no families NO_FAMILY", () => {
    expect(decideHomeFamily(viewer(), A, true)).toEqual({ ok: false, error: NO_FAMILY });
  });

  it("refuses a family that is not the member's", () => {
    expect(decideHomeFamily(viewer({ familyIds: [A] }), B, true)).toEqual({
      ok: false,
      error: NOT_YOUR_FAMILY,
    });
  });

  it("refuses a missing family and a malformed id", () => {
    const sa = viewer({ role: "super_admin" });
    expect(decideHomeFamily(sa, A, false)).toEqual({ ok: false, error: NOT_YOUR_FAMILY });
    expect(decideHomeFamily(sa, "nope", true)).toEqual({ ok: false, error: NOT_YOUR_FAMILY });
    expect(decideHomeFamily(sa, undefined, true)).toEqual({ ok: false, error: NOT_YOUR_FAMILY });
  });

  it("lets a super admin pick any existing family", () => {
    expect(decideHomeFamily(viewer({ role: "super_admin" }), B, true)).toEqual({
      ok: true,
      familyId: B,
    });
  });
});

describe("refusal texts", () => {
  it("are the agreed sentences", () => {
    expect(FAMILY_FULL).toBe("A family can have at most 8 people");
    expect(FAMILY_HAS_VACATIONS).toBe("Move or delete this family's vacations first");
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

describe("familiesOverCap", () => {
  const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `p${i + from}`);

  it("names the one full family among several", () => {
    const over = familiesOverCap([
      { familyId: "a", currentIds: ids(3), nextIds: ids(4) },
      { familyId: "b", currentIds: ids(8), nextIds: ids(9) },
      { familyId: "c", currentIds: ids(7), nextIds: ids(8) },
    ]);
    expect(over).toEqual(["b"]);
  });

  it("is empty when every family has room", () => {
    expect(
      familiesOverCap([
        { familyId: "a", currentIds: ids(2), nextIds: ids(3) },
        { familyId: "b", currentIds: [], nextIds: ids(8) },
      ]),
    ).toEqual([]);
  });

  it("allows a family above the cap that only shrinks", () => {
    expect(familiesOverCap([{ familyId: "a", currentIds: ids(10), nextIds: ids(9) }])).toEqual([]);
  });

  it("refuses a new person added to two families when the second is full", () => {
    const first = ids(2);
    const second = ids(8);
    expect(
      familiesOverCap([
        { familyId: "a", currentIds: first, nextIds: [...first, "new"] },
        { familyId: "b", currentIds: second, nextIds: [...second, "new"] },
      ]),
    ).toEqual(["b"]);
  });

  it("honours a custom max", () => {
    expect(familiesOverCap([{ familyId: "a", currentIds: ids(2), nextIds: ids(3) }], 2)).toEqual(["a"]);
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
