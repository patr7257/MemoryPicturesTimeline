import { describe, expect, it } from "vitest";

import type { Viewer } from "./access-policy";
import { MOVE_MAX, planPhotoMove, type MoveSource } from "./photo-move";

const member: Viewer = { userId: "u-kid", email: "k@x.dk", name: "K", role: "member", personId: "p-kid", familyIds: [] };
const admin: Viewer = { ...member, userId: "u-admin", role: "super_admin" };
const photo = (over: Partial<MoveSource> = {}): MoveSource => ({
  id: "ph-1",
  tripId: "trip-a",
  uploaderId: "u-kid",
  locationInferred: false,
  ...over,
});
const target = { id: "trip-b" };

describe("planPhotoMove", () => {
  it("moves the uploader's own photo and names the vacation it leaves", () => {
    expect(planPhotoMove(member, [photo()], target)).toEqual({
      ok: true,
      photoIds: ["ph-1"],
      clearLocation: [],
      fromTripIds: ["trip-a"],
    });
  });

  it("lets a super admin move anyone's photo", () => {
    expect(planPhotoMove(admin, [photo({ uploaderId: "u-mom" })], target).ok).toBe(true);
  });

  it("refuses a photo the viewer did not upload", () => {
    expect(planPhotoMove(member, [photo({ uploaderId: "u-mom" })], target)).toEqual({
      ok: false,
      error: "Only the uploader or a super admin can move this photo",
    });
  });

  it("refuses the whole move when one photo is not visible", () => {
    expect(planPhotoMove(member, [photo(), null], target)).toEqual({ ok: false, error: "Photo not found" });
  });

  it("refuses a vacation the viewer cannot see", () => {
    expect(planPhotoMove(member, [photo()], null)).toEqual({ ok: false, error: "Vacation not found" });
  });

  it("refuses an empty or oversized list", () => {
    expect(planPhotoMove(member, [], target).ok).toBe(false);
    const many = Array.from({ length: MOVE_MAX + 1 }, (_, i) => photo({ id: `ph-${i}` }));
    expect(planPhotoMove(member, many, target).ok).toBe(false);
  });

  it("takes unsorted photos in, with no vacation to leave", () => {
    expect(planPhotoMove(member, [photo({ tripId: null })], target)).toEqual({
      ok: true,
      photoIds: ["ph-1"],
      clearLocation: [],
      fromTripIds: [],
    });
  });

  it("skips photos already in the vacation", () => {
    const plan = planPhotoMove(member, [photo({ tripId: "trip-b" }), photo({ id: "ph-2" })], target);
    expect(plan).toEqual({ ok: true, photoIds: ["ph-2"], clearLocation: [], fromTripIds: ["trip-a"] });
  });

  it("drops a location borrowed from the old vacation", () => {
    const plan = planPhotoMove(member, [photo({ locationInferred: true }), photo({ id: "ph-2" })], target);
    expect(plan.ok && plan.clearLocation).toEqual(["ph-1"]);
  });
});
