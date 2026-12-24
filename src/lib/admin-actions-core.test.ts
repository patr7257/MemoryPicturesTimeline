import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import {
  ALREADY_PLACED,
  NOT_ADMIN,
  setFamilyPlanCore,
  setTripHomeFamilyCore,
  type AdminStore,
} from "./admin-actions-core";
import { GB } from "./plans";
import { VACATIONS_FULL } from "./quota";

const FAMILY = "11111111-1111-4111-8111-111111111111";
const TRIP = "22222222-2222-4222-8222-222222222222";
const MISSING = "33333333-3333-4333-8333-333333333333";

const admin: Viewer = { userId: "u-a", email: "a@x.dk", name: "A", role: "super_admin", personId: null, familyIds: [] };
const member: Viewer = { userId: "u-m", email: "m@x.dk", name: "M", role: "member", personId: null, familyIds: [FAMILY] };

type Call = [string, ...unknown[]];

function fakeStore(opts: { plan?: string; usedBytes?: number; unmeasured?: number; unplacedTrips?: string[]; full?: boolean } = {}) {
  const calls: Call[] = [];
  const unplaced = new Set(opts.unplacedTrips ?? [TRIP]);
  const store: AdminStore = {
    async findFamilyForPlan(id) {
      calls.push(["findFamilyForPlan", id]);
      return id === FAMILY
        ? { plan: opts.plan ?? "free", usedBytes: opts.usedBytes ?? 0, unmeasured: opts.unmeasured ?? 0, people: 1, vacations: 1 }
        : null;
    },
    async updatePlan(id, plan) {
      calls.push(["updatePlan", id, plan]);
    },
    async familyExists(id) {
      calls.push(["familyExists", id]);
      return id === FAMILY;
    },
    async placeTrip(tripId, familyId) {
      calls.push(["placeTrip", tripId, familyId]);
      if (opts.full) return "full";
      return unplaced.delete(tripId) ? 1 : 0;
    },
  };
  return { store, calls, writes: () => calls.filter(([n]) => n === "updatePlan" || n === "placeTrip") };
}

describe("setFamilyPlanCore", () => {
  it("refuses a member and a missing viewer without touching the store", async () => {
    for (const v of [member, null]) {
      const s = fakeStore();
      expect(await setFamilyPlanCore(v, s.store, FAMILY, "plus")).toEqual({ ok: false, error: NOT_ADMIN });
      expect(s.calls).toEqual([]);
    }
  });

  it("refuses a bad uuid, an unknown plan and an unknown family without a write", async () => {
    const s = fakeStore();
    expect(await setFamilyPlanCore(admin, s.store, "nope", "plus")).toEqual({ ok: false, error: "Unknown family" });
    expect(await setFamilyPlanCore(admin, s.store, FAMILY, "gold")).toEqual({ ok: false, error: "Unknown plan" });
    expect(await setFamilyPlanCore(admin, s.store, MISSING, "plus")).toEqual({ ok: false, error: "Unknown family" });
    expect(s.writes()).toEqual([]);
  });

  it("refuses leaving founder with unmeasured photos, without a write", async () => {
    const s = fakeStore({ plan: "founder", unmeasured: 3 });
    expect(await setFamilyPlanCore(admin, s.store, FAMILY, "free")).toEqual({
      ok: false,
      error: "Measure this family's photos first (pnpm backfill:photo-bytes)",
    });
    expect(s.writes()).toEqual([]);
  });

  it("writes once and returns a warning when the plan is below usage", async () => {
    const s = fakeStore({ plan: "plus", usedBytes: 3 * GB });
    const r = await setFamilyPlanCore(admin, s.store, FAMILY, "free");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warning).toContain("3 GB");
    expect(s.writes()).toEqual([["updatePlan", FAMILY, "free"]]);
  });

  it("writes once with no warning on a plain upgrade", async () => {
    const s = fakeStore({ plan: "free", usedBytes: 1 * GB });
    expect(await setFamilyPlanCore(admin, s.store, FAMILY, "plus")).toEqual({ ok: true, warning: null });
    expect(s.writes()).toEqual([["updatePlan", FAMILY, "plus"]]);
  });
});

describe("setTripHomeFamilyCore", () => {
  it("refuses a member and a missing viewer without touching the store", async () => {
    for (const v of [member, null]) {
      const s = fakeStore();
      expect(await setTripHomeFamilyCore(v, s.store, TRIP, FAMILY)).toEqual({ ok: false, error: NOT_ADMIN });
      expect(s.calls).toEqual([]);
    }
  });

  it("refuses bad uuids and an unknown family without a write", async () => {
    const s = fakeStore();
    expect(await setTripHomeFamilyCore(admin, s.store, "x", FAMILY)).toEqual({ ok: false, error: "Unknown vacation or family" });
    expect(await setTripHomeFamilyCore(admin, s.store, TRIP, "x")).toEqual({ ok: false, error: "Unknown vacation or family" });
    expect(await setTripHomeFamilyCore(admin, s.store, TRIP, MISSING)).toEqual({ ok: false, error: "Unknown family" });
    expect(s.writes()).toEqual([]);
  });

  it("refuses a vacation that is unknown or already placed", async () => {
    const s = fakeStore({ unplacedTrips: [] });
    expect(await setTripHomeFamilyCore(admin, s.store, TRIP, FAMILY)).toEqual({ ok: false, error: ALREADY_PLACED });
  });

  it("refuses a family whose plan holds no more vacations", async () => {
    const s = fakeStore({ full: true });
    expect(await setTripHomeFamilyCore(admin, s.store, TRIP, FAMILY)).toEqual({ ok: false, error: VACATIONS_FULL });
  });

  it("places an unplaced vacation with exactly one write, and not a second time", async () => {
    const s = fakeStore();
    expect(await setTripHomeFamilyCore(admin, s.store, TRIP, FAMILY)).toEqual({ ok: true });
    expect(s.writes()).toEqual([["placeTrip", TRIP, FAMILY]]);
    expect(await setTripHomeFamilyCore(admin, s.store, TRIP, FAMILY)).toEqual({ ok: false, error: ALREADY_PLACED });
  });
});
