// Lookups for the share dialog and the tag picker. Decisions are pure
// functions in share-rules.ts and access-policy.ts; this file loads facts.
import "server-only";

import { eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { members, people, tripPeople, tripShares } from "@/db/schema";
import { canShareTrip, isUuid, type Viewer } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import {
  getPersonFacts,
  getVisiblePeople,
  type FamilyWithMembers,
  type PersonChoice,
} from "@/lib/family-queries";
import { buildTripSharing, mergeByName, NO_SHARING, type TripSharing } from "@/lib/share-rules";

// The family whose people this viewer may share the vacation with: its home
// family, or the active one while it has none. Null when the home family is not
// the viewer's to see.
export async function shareFamily(viewer: Viewer, trip: { familyId: string | null }): Promise<FamilyWithMembers | null> {
  const { families, active } = await getFamilyScope(viewer);
  return trip.familyId === null ? active : (families.find((f) => f.id === trip.familyId) ?? null);
}

// The person behind the login that added the vacation.
async function creatorPersonId(userId: string | null): Promise<string | null> {
  if (userId === null) return null;
  const [row] = await getDb()
    .select({ personId: members.personId })
    .from(user)
    .innerJoin(members, sql`${members.email} = lower(${user.email})`)
    .where(eq(user.id, userId));
  return row?.personId ?? null;
}

// What the viewer may see and change about who sees this vacation
// (buildTripSharing). The caller has already checked visibility.
export async function getTripSharing(
  viewer: Viewer,
  trip: { id: string; createdBy: string | null; familyId: string | null },
): Promise<TripSharing> {
  const db = getDb();
  const tagged = await db
    .select({ personId: tripPeople.personId })
    .from(tripPeople)
    .where(eq(tripPeople.tripId, trip.id));
  const taggedIds = tagged.map((t) => t.personId);
  if (!canShareTrip(viewer, { createdBy: trip.createdBy, personIds: taggedIds })) return NO_SHARING;

  const [visible, family, creatorId, shares] = await Promise.all([
    getVisiblePeople(viewer),
    shareFamily(viewer, trip),
    creatorPersonId(trip.createdBy),
    db.select({ personId: tripShares.personId }).from(tripShares).where(eq(tripShares.tripId, trip.id)),
  ]);
  return buildTripSharing(viewer, {
    family,
    visible,
    facts: await getPersonFacts(visible.map((p) => p.id)),
    tagged: taggedIds,
    creatorId,
    shares: shares.map((s) => s.personId),
  });
}

// The people the viewer may tag: those they see plus those already tagged on
// the vacation (who stay as they are), by name.
export async function getTagTargets(viewer: Viewer, taggedIds: readonly string[]): Promise<PersonChoice[]> {
  const visible = await getVisiblePeople(viewer);
  const seen = new Set(visible.map((p) => p.id));
  const missing = Array.from(new Set(taggedIds.filter((id) => isUuid(id) && !seen.has(id))));
  if (missing.length === 0) return visible;
  const extra = await getDb()
    .select({ id: people.id, name: people.name })
    .from(people)
    .where(inArray(people.id, missing));
  // Only the name of someone outside the viewer families is theirs to see.
  return mergeByName(visible, extra.map((p) => ({ ...p, color: null })));
}
