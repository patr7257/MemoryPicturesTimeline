// Storage used per family, from photos.bytes. Server-only.
import "server-only";

import { eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { families, photos, trips } from "@/db/schema";
import type { QuotaFacts } from "@/lib/quota";

export type FamilyUsage = { usedBytes: number; photos: number; unmeasured: number };

// Photos of every vacation whose home family is in familyIds. A photo without
// a stored size counts as 0 bytes and is reported as unmeasured. Families with
// no photos are present with zeros.
export async function familyUsage(familyIds: readonly string[]): Promise<Map<string, FamilyUsage>> {
  const out = new Map<string, FamilyUsage>();
  if (familyIds.length === 0) return out;
  for (const id of familyIds) out.set(id, { usedBytes: 0, photos: 0, unmeasured: 0 });
  const rows = await getDb()
    .select({
      familyId: trips.familyId,
      usedBytes: sql<string>`coalesce(sum(coalesce(${photos.bytes}, 0)), 0)`,
      photos: sql<string>`count(${photos.id})`,
      unmeasured: sql<string>`count(${photos.id}) filter (where ${photos.bytes} is null)`,
    })
    .from(photos)
    .innerJoin(trips, eq(trips.id, photos.tripId))
    .where(inArray(trips.familyId, [...familyIds]))
    .groupBy(trips.familyId);
  for (const r of rows) {
    if (r.familyId === null) continue;
    out.set(r.familyId, {
      usedBytes: Number(r.usedBytes),
      photos: Number(r.photos),
      unmeasured: Number(r.unmeasured),
    });
  }
  return out;
}

// null when the vacation has no home family (nothing to meter).
export async function quotaFactsForTrip(tripId: string): Promise<QuotaFacts> {
  const db = getDb();
  const [trip] = await db.select({ familyId: trips.familyId }).from(trips).where(eq(trips.id, tripId));
  if (!trip?.familyId) return null;
  const [family] = await db.select({ plan: families.plan }).from(families).where(eq(families.id, trip.familyId));
  if (!family) return null;
  const usage = await familyUsage([trip.familyId]);
  return { planId: family.plan, usedBytes: usage.get(trip.familyId)?.usedBytes ?? 0 };
}
