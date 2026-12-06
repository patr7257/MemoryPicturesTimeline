// The storage rule: a family's plan limits what its vacations may hold. Pure.
import { planOf } from "./plans";

export const STORAGE_FULL =
  "This family's storage is full. Nothing is lost, but new photos need a bigger plan.";

// null: an unplaced vacation or sort later, which no plan meters.
export type QuotaFacts = { planId: string; usedBytes: number } | null;

export function isOverLimit(planId: string, usedBytes: number): boolean {
  const limit = planOf(planId).storageBytes;
  return limit !== null && usedBytes > limit;
}

export type FinalizeLimitStep = "continue" | "return-existing" | "refuse-and-delete";

// What finalize does after the limit check. A photo row that exists by now
// means a concurrent request stored this very photo: its bytes are what made
// the check fail, and its original must never be deleted.
export function finalizeLimitStep(input: { allowed: boolean; rowExists: boolean }): FinalizeLimitStep {
  if (input.allowed) return "continue";
  return input.rowExists ? "return-existing" : "refuse-and-delete";
}

export function uploadAllowed(facts: QuotaFacts, incomingBytes: number): boolean {
  if (facts === null) return true;
  return !isOverLimit(facts.planId, facts.usedBytes + incomingBytes);
}
