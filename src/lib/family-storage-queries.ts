// Server-only.
import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { families } from "@/db/schema";
import type { FamilyStorageFacts } from "@/lib/family-storage";
import { familyUsage } from "@/lib/usage-queries";

// The reader for familyStorageViews: usage and plan of exactly these ids.
export async function loadFamilyStorage(ids: string[]): Promise<FamilyStorageFacts[]> {
  const [usage, plans] = await Promise.all([
    familyUsage(ids),
    getDb().select({ id: families.id, plan: families.plan }).from(families).where(inArray(families.id, ids)),
  ]);
  return plans.map((p) => ({ id: p.id, plan: p.plan, ...(usage.get(p.id) ?? { usedBytes: 0, photos: 0, unmeasured: 0 }) }));
}
