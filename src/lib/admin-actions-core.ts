// The decisions behind the admin server actions: guard, validation, check
// order and refusal texts. Storage comes in through AdminStore, so this file
// has no database, auth or Next imports and is unit tested with a fake store
// (admin-actions-core.test.ts).
import { isSuperAdmin, type Viewer } from "./access-policy";
import { decidePlanChange } from "./admin-stats";
import type { ActionResult } from "./action-result";
import { isUuid } from "./family-admin";
import { isPlanId, type PlanId } from "./plans";
import { VACATIONS_FULL } from "./quota";

export type AdminStore = {
  // The family's stored plan id and usage, or null when the family is missing.
  findFamilyForPlan(familyId: string): Promise<{ plan: string; usedBytes: number; unmeasured: number; people: number; vacations: number } | null>;
  updatePlan(familyId: string, planId: PlanId): Promise<void>;
  familyExists(familyId: string): Promise<boolean>;
  // Sets the home family only where the vacation has none (family_id IS NULL).
  // Returns the number of rows changed, or "full" when the family's plan holds no
  // more vacations.
  placeTrip(tripId: string, familyId: string): Promise<number | "full">;
};

export const NOT_ADMIN = "Only a super admin can do this";
export const UNKNOWN_FAMILY = "Unknown family";
export const UNKNOWN_PLAN = "Unknown plan";
export const UNKNOWN_TRIP_OR_FAMILY = "Unknown vacation or family";
export const ALREADY_PLACED = "That vacation already has a home family, or no longer exists";

const refuse = (error: string) => ({ ok: false as const, error });

export async function setFamilyPlanCore(
  viewer: Viewer | null,
  store: AdminStore,
  familyId: string,
  planId: string,
): Promise<ActionResult<{ warning: string | null }>> {
  if (!viewer || !isSuperAdmin(viewer)) return refuse(NOT_ADMIN);
  if (!isUuid(familyId)) return refuse(UNKNOWN_FAMILY);
  if (!isPlanId(planId)) return refuse(UNKNOWN_PLAN);
  const family = await store.findFamilyForPlan(familyId);
  if (!family) return refuse(UNKNOWN_FAMILY);
  const current: PlanId = isPlanId(family.plan) ? family.plan : "free";
  const decision = decidePlanChange({ ...family, planId: current }, planId);
  if (!decision.ok) return refuse(decision.error);
  await store.updatePlan(familyId, planId);
  return { ok: true, warning: decision.warning };
}

export async function setTripHomeFamilyCore(
  viewer: Viewer | null,
  store: AdminStore,
  tripId: string,
  familyId: string,
): Promise<ActionResult> {
  if (!viewer || !isSuperAdmin(viewer)) return refuse(NOT_ADMIN);
  if (!isUuid(tripId) || !isUuid(familyId)) return refuse(UNKNOWN_TRIP_OR_FAMILY);
  if (!(await store.familyExists(familyId))) return refuse(UNKNOWN_FAMILY);
  const placed = await store.placeTrip(tripId, familyId);
  if (placed === "full") return refuse(VACATIONS_FULL);
  if (placed === 0) return refuse(ALREADY_PLACED);
  return { ok: true };
}
