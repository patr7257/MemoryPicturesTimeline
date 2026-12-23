// The storage rule: a family's plan limits what its vacations may hold. Pure.
import { planOf } from "./plans";

export const STORAGE_FULL =
  "This family's storage is full. Nothing is lost, but no more photos can be added.";

// The free plan counts vacations and photos instead. These texts also show in
// the iPhone app, where nothing may point to a purchase.
export const VACATIONS_FULL = "This family has all the vacations its plan has room for.";
export const PHOTOS_FULL = "This vacation has all the photos its plan has room for.";
export const UNSORTED_FULL = "Sort the photos you already have waiting before you add more.";

export function vacationFits(planId: string, vacations: number): boolean {
  const max = planOf(planId).maxVacations;
  return max === null || vacations < max;
}

export function photosFit(planId: string, inVacation: number, adding = 1): boolean {
  const max = planOf(planId).maxPhotosPerVacation;
  return max === null || inVacation + adding <= max;
}

// Photos waiting in Unsorted belong to no family, so someone whose families are
// all on a counting plan may have as many waiting as one such family can hold.
export function unsortedFits(planIds: readonly string[], waiting: number): boolean {
  const room = planIds.map((id) => {
    const { maxVacations, maxPhotosPerVacation } = planOf(id);
    return maxVacations === null || maxPhotosPerVacation === null ? null : maxVacations * maxPhotosPerVacation;
  });
  if (room.length === 0 || room.includes(null)) return true;
  return waiting < Math.max(...(room as number[]));
}

// null: an unplaced vacation or sort later, which no plan meters.
export type QuotaFacts = { planId: string; usedBytes: number } | null;

export function isOverLimit(planId: string, usedBytes: number): boolean {
  const limit = planOf(planId).storageBytes;
  return limit !== null && usedBytes > limit;
}

// At the limit counts as full (nothing more fits); over it is strictly above.
export function isFull(planId: string, usedBytes: number): boolean {
  const limit = planOf(planId).storageBytes;
  return limit !== null && usedBytes >= limit;
}

export type FinalizeLimitStep = "continue" | "return-existing" | "refuse";

// What finalize does after the limit check. A photo row that exists by now
// means a concurrent request stored this very photo: its bytes are what made
// the check fail, so the answer is that row, not a refusal. A refusal never
// deletes the original either (see the finalize route).
export function finalizeLimitStep(input: { allowed: boolean; rowExists: boolean }): FinalizeLimitStep {
  if (input.allowed) return "continue";
  return input.rowExists ? "return-existing" : "refuse";
}

// The check uses the original's size, while stored usage also counts the two
// resized copies, so a family can end slightly above its limit by design.
export function uploadAllowed(facts: QuotaFacts, incomingBytes: number): boolean {
  if (facts === null) return true;
  return !isOverLimit(facts.planId, facts.usedBytes + incomingBytes);
}
