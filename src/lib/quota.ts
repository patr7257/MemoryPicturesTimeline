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
