// Storage used per family, from photos.bytes. Server-only.
import "server-only";

import { count, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { families, familyPeople, photos, trips } from "@/db/schema";
import type { CapacityFacts } from "@/lib/capacity";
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

type Reader = Pick<ReturnType<typeof getDb>, "select">;

// The counts a plan limits. Pass the transaction that holds the lock.
export async function peopleIn(familyId: string, db: Reader = getDb()): Promise<number> {
  const [row] = await db.select({ n: count() }).from(familyPeople).where(eq(familyPeople.familyId, familyId));
  return Number(row?.n ?? 0);
}

export async function vacationsIn(familyId: string, db: Reader = getDb()): Promise<number> {
  const [row] = await db.select({ n: count() }).from(trips).where(eq(trips.familyId, familyId));
  return Number(row?.n ?? 0);
}

export async function photosIn(tripId: string, db: Reader = getDb()): Promise<number> {
  const [row] = await db.select({ n: count() }).from(photos).where(eq(photos.tripId, tripId));
  return Number(row?.n ?? 0);
}

// The plan of a vacation's home family, for the counted limits. An unplaced
// vacation reads as a plan that counts nothing.
export async function planOfFamily(familyId: string | null): Promise<string> {
  if (familyId === null) return "founder";
  const [row] = await getDb().select({ plan: families.plan }).from(families).where(eq(families.id, familyId));
  return row?.plan ?? "free";
}

export async function plansOf(familyIds: readonly string[]): Promise<string[]> {
  if (familyIds.length === 0) return [];
  const rows = await getDb().select({ plan: families.plan }).from(families).where(inArray(families.id, [...familyIds]));
  return rows.map((r) => r.plan);
}

// null when there is no home family (nothing to meter). One query: the plan
// and the bytes of every photo in the family's vacations.
export async function quotaFactsForFamily(familyId: string | null): Promise<QuotaFacts> {
  if (familyId === null) return null;
  const [row] = await getDb()
    .select({
      plan: families.plan,
      usedBytes: sql<string>`coalesce(sum(coalesce(${photos.bytes}, 0)), 0)`,
    })
    .from(families)
    .leftJoin(trips, eq(trips.familyId, families.id))
    .leftJoin(photos, eq(photos.tripId, trips.id))
    .where(eq(families.id, familyId))
    .groupBy(families.plan);
  return row ? { planId: row.plan, usedBytes: Number(row.usedBytes) } : null;
}

// What the capacity warnings look at, in one statement.
export async function readCapacity(): Promise<CapacityFacts> {
  const rows = await getDb()
    .select({
      id: families.id,
      name: families.name,
      planId: families.plan,
      usedBytes: sql<string>`coalesce(sum(${photos.bytes}), 0)`,
      // Everything stored, unsorted photos and unplaced vacations included.
      totalBytes: sql<string>`(select coalesce(sum(all_photos.bytes), 0) from photos as all_photos)`,
      databaseBytes: sql<string>`pg_database_size(current_database())`,
    })
    .from(families)
    .leftJoin(trips, eq(trips.familyId, families.id))
    .leftJoin(photos, eq(photos.tripId, trips.id))
    .groupBy(families.id);
  return {
    totalBytes: Number(rows[0]?.totalBytes ?? 0),
    databaseBytes: Number(rows[0]?.databaseBytes ?? 0),
    families: rows.map((r) => ({ id: r.id, name: r.name, planId: r.planId, usedBytes: Number(r.usedBytes) })),
  };
}
