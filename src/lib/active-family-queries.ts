// Server-only.
import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { tripPeople, trips } from "@/db/schema";
import { visibleTripIds } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import { ACTIVE_FAMILY_COOKIE, filterTripIds, pickActiveFamily, type TripFilter } from "@/lib/active-family";
import { getViewerFamilies, getVisiblePeople, type FamilyWithMembers, type PersonChoice } from "@/lib/family-queries";

export type FamilyScope = {
  // Every family the viewer can switch between.
  families: FamilyWithMembers[];
  active: FamilyWithMembers | null;
  // The active family as the list the forms take: one entry, or none.
  activeOnly: FamilyWithMembers[];
  // The people of the active family; everyone the viewer sees without one.
  people: PersonChoice[];
};

// Memoized per request: the layout and the page share it (getViewer is too, so
// the viewer is the same object).
export const getFamilyScope = cache(async (viewer: Viewer): Promise<FamilyScope> => {
  const [families, everyone, jar] = await Promise.all([getViewerFamilies(viewer), getVisiblePeople(viewer), cookies()]);
  const active = pickActiveFamily(families, jar.get(ACTIVE_FAMILY_COOKIE)?.value, viewer.personId);
  return {
    families,
    active,
    activeOnly: active ? [active] : [],
    people: active ? everyone.filter((p) => active.memberIds.includes(p.id)) : everyone,
  };
});

// The vacations the viewer may see, narrowed by the filter. Never more than
// visibleTripIds, whatever ids the filter holds.
export async function filteredTripIds(viewer: Viewer, filter: TripFilter): Promise<Set<string>> {
  const db = getDb();
  const [visible, families] = await Promise.all([visibleTripIds(viewer), getViewerFamilies(viewer)]);
  if (visible !== "all" && visible.size === 0) return new Set();
  const mine = visible === "all" ? undefined : [...visible];
  const [rows, tags] = await Promise.all([
    db.select({ id: trips.id, familyId: trips.familyId }).from(trips).where(mine && inArray(trips.id, mine)),
    db.select().from(tripPeople).where(mine && inArray(tripPeople.tripId, mine)),
  ]);
  const tagged = new Map<string, string[]>();
  for (const t of tags) tagged.set(t.tripId, [...(tagged.get(t.tripId) ?? []), t.personId]);
  return filterTripIds(
    rows.map((r) => ({ ...r, personIds: tagged.get(r.id) ?? [] })),
    families,
    filter,
  );
}
