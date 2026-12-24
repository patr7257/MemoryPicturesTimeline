// The active family: a viewer in several families looks at one at a time. It is
// chosen in the avatar menu or under Settings, Active family, and remembered per
// device. It narrows what the pages list and is never a permission: a link to
// any vacation the viewer may see keeps working. Pure; the lookups are in
// active-family-queries.ts.
import { matchesPeople, type Match } from "./person-filter";

export const ACTIVE_FAMILY_COOKIE = "vt.family";

export type FamilyFacts = { id: string; memberIds: readonly string[] };

// The remembered family while it is still one of the viewer's; otherwise one the
// viewer is in, otherwise the first. A family without people is a last resort.
export function pickActiveFamily<T extends FamilyFacts>(
  families: readonly T[],
  remembered: string | undefined,
  personId: string | null,
): T | null {
  return (
    families.find((f) => f.id === remembered) ??
    families.find((f) => personId !== null && f.memberIds.includes(personId)) ??
    families.find((f) => f.memberIds.length > 0) ??
    families[0] ??
    null
  );
}

export type TripFacts = { id: string; familyId: string | null; personIds: readonly string[] };

const belongsTo = (trip: TripFacts, family: FamilyFacts) =>
  trip.familyId === family.id || trip.personIds.some((id) => family.memberIds.includes(id));

// A vacation shows in a family when it is stored there or someone of the family
// was on it. One that fits none of the viewer's families (shared from outside,
// say) shows in every one, or it could not be found at all.
export function inActiveFamily(trip: TripFacts, active: FamilyFacts | null, families: readonly FamilyFacts[]): boolean {
  if (active === null || belongsTo(trip, active)) return true;
  return !families.some((f) => belongsTo(trip, f));
}

export type TripFilter = {
  // null: no family to narrow by (the viewer is in none).
  familyId: string | null;
  personIds: readonly string[];
  match: Match;
};

export function filterTripIds(
  trips: readonly TripFacts[],
  families: readonly FamilyFacts[],
  filter: TripFilter,
): Set<string> {
  const active = families.find((f) => f.id === filter.familyId) ?? null;
  return new Set(
    trips
      .filter((t) => inActiveFamily(t, active, families) && matchesPeople(filter.personIds, t.personIds, filter.match))
      .map((t) => t.id),
  );
}
