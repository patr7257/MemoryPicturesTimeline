import type { Viewer } from "./access-policy";
import { isSuperAdmin } from "./access-policy";
import { isUuid } from "./family-admin";

// Super admin: any family. Member: only a family in viewer.familyIds.
export function canPickHomeFamily(v: Viewer, familyId: string): boolean {
  return isSuperAdmin(v) || v.familyIds.includes(familyId);
}

export type HomeFamilyLabel =
  | { kind: "none" }
  | { kind: "own"; id: string; name: string }
  | { kind: "other" };

// What the edit form may show of a vacation's home family: the name only to a
// super admin or a member of that family, otherwise just that it is another one.
export function homeFamilyLabel(v: Viewer, family: { id: string; name: string } | null): HomeFamilyLabel {
  if (family === null) return { kind: "none" };
  if (isSuperAdmin(v) || v.familyIds.includes(family.id)) {
    return { kind: "own", id: family.id, name: family.name };
  }
  return { kind: "other" };
}

// Moving a vacation to another home family: free while it has none, otherwise
// only for a super admin or someone in the current home family.
export function canMoveHomeFamily(v: Viewer, currentFamilyId: string | null): boolean {
  return currentFamilyId === null || isSuperAdmin(v) || v.familyIds.includes(currentFamilyId);
}

export const NO_FAMILY = "Ask an admin to add you to a family before you create a vacation";
export const NO_FAMILY_ADMIN = "Create a family first under Admin, Families";
export const NOT_YOUR_FAMILY = "Pick one of your own families";
export const CANNOT_MOVE_HOME = "Only someone in this vacation's home family or a super admin can move it";
export const FAMILY_HAS_VACATIONS = "Move or delete this family's vacations first";
// Names no plan or price: it also shows in the iPhone app.
export const FAMILY_FULL = "This family has all the people its plan has room for.";

// The home family a vacation is created in or moved to. exists: the id is a
// family row (the caller looks it up; only meaningful when the id is a uuid).
export function decideHomeFamily(
  v: Viewer,
  familyId: unknown,
  exists: boolean,
): { ok: true; familyId: string } | { ok: false; error: string } {
  if (!isSuperAdmin(v) && v.familyIds.length === 0) return { ok: false, error: NO_FAMILY };
  if (!isUuid(familyId) || !exists || !canPickHomeFamily(v, familyId)) {
    return { ok: false, error: NOT_YOUR_FAMILY };
  }
  return { ok: true, familyId };
}

export type HomeFamilyPlan = {
  place: { tripId: string; familyId: string }[];
  unclear: {
    tripId: string;
    reason: "no people" | "no shared family" | "several shared families";
  }[];
};

// Backfill planner. A vacation whose tagged people all share exactly one family goes there.
export function planHomeFamilies(
  trips: { tripId: string; personIds: string[] }[],
  familiesByPerson: Map<string, string[]>,
): HomeFamilyPlan {
  const plan: HomeFamilyPlan = { place: [], unclear: [] };
  for (const trip of trips) {
    if (trip.personIds.length === 0) {
      plan.unclear.push({ tripId: trip.tripId, reason: "no people" });
      continue;
    }
    let shared: Set<string> | undefined;
    for (const personId of trip.personIds) {
      const mine = new Set(familiesByPerson.get(personId) ?? []);
      shared = shared === undefined ? mine : new Set([...shared].filter((f) => mine.has(f)));
    }
    const ids = [...(shared ?? new Set<string>())];
    if (ids.length === 0) plan.unclear.push({ tripId: trip.tripId, reason: "no shared family" });
    else if (ids.length > 1) plan.unclear.push({ tripId: trip.tripId, reason: "several shared families" });
    else plan.place.push({ tripId: trip.tripId, familyId: ids[0] });
  }
  return plan;
}

// Ids of the families whose change is refused; empty when every change is allowed.
// max: how many people the family's plan holds.
export function familiesOverCap(
  changes: readonly { familyId: string; currentIds: readonly string[]; nextIds: readonly string[]; max: number }[],
): string[] {
  return changes
    .filter((c) => !familyChangeAllowed(c.currentIds, c.nextIds, c.max))
    .map((c) => c.familyId);
}

// Adding is refused when it would exceed the cap; a family already above it may only shrink or stay.
export function familyChangeAllowed(
  currentIds: readonly string[],
  nextIds: readonly string[],
  max: number,
): boolean {
  if (new Set(nextIds).size <= max) return true;
  const current = new Set(currentIds);
  return nextIds.every((id) => current.has(id));
}
