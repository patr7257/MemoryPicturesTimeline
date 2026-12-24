// Storage per family for /family. Pure: the reader is injected so the scope
// rule (only the families asked for) is testable without a database.
import { toFamilyView } from "./admin-stats";
import { planOf, type PlanId } from "./plans";

export type StorageInfo = {
  usedBytes: number;
  limitBytes: number | null;
  fraction: number | null;
  overLimit: boolean;
  full: boolean;
};

// What a plan that counts vacations allows, and how many there are.
export type VacationCount = { used: number; max: number; photosPerVacation: number | null };

// How much of its plan a family has used, on every plan. The storage is StorageInfo.
export type FamilyLimits = Record<"people" | "vacations", { used: number; max: number }>;

export type FamilyStorageFacts = {
  id: string;
  plan: string | null;
  usedBytes: number;
  photos: number;
  unmeasured: number;
};

// Asks load for exactly familyIds (never when the list is empty) and returns a
// record keyed by family id. A row for a family that was not asked for is dropped.
export async function familyStorageViews(
  familyIds: readonly string[],
  load: (ids: string[]) => Promise<FamilyStorageFacts[]>,
): Promise<Record<string, StorageInfo>> {
  const out: Record<string, StorageInfo> = {};
  if (familyIds.length === 0) return out;
  const asked = new Set(familyIds);
  for (const f of await load([...familyIds])) {
    if (!asked.has(f.id)) continue;
    const v = toFamilyView({
      id: f.id,
      name: "",
      planId: planOf(f.plan).id as PlanId,
      people: 0,
      logins: 0,
      vacations: 0,
      photos: f.photos,
      usedBytes: f.usedBytes,
      unmeasured: f.unmeasured,
      lastUploadAt: null,
    });
    out[f.id] = { usedBytes: v.usedBytes, limitBytes: v.limitBytes, fraction: v.fraction, overLimit: v.overLimit, full: v.full };
  }
  return out;
}
