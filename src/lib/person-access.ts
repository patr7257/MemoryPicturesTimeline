// Which personal plan someone effectively has, and why. Pure. The lookups are in
// feature-access.ts.
import type { BoughtPersonPlan } from "./payments";
import { PERSON_PLANS_ENFORCED, type PersonPlanId } from "./plans";
import type { Billing } from "./pricing-copy";

// The period of a plan nobody is billed for: founder access, and a family plan
// set by hand while nothing can be bought. Counted as yearly.
export const UNBILLED_PERIOD: Billing = "yearly";

export type PersonAccess = {
  planId: PersonPlanId;
  // founder-family: free for as long as they are in one.
  // not-sold-yet: the switch is off, so everything is open to everyone.
  // own-plan: what they bought, or Basic.
  reason: "founder-family" | "not-sold-yet" | "own-plan";
  // The period the plan runs in; null while they have none.
  billing: Billing | null;
};

// familyPlans: the plan ids of every family the person is in, not only the
// active one.
export function effectivePersonAccess(
  familyPlans: readonly string[],
  {
    bought = null,
    preview = null,
    enforced = PERSON_PLANS_ENFORCED,
  }: {
    bought?: BoughtPersonPlan | null;
    // On a developer's machine only (plan-preview.ts); wins over everything.
    preview?: PersonPlanId | null;
    enforced?: boolean;
  } = {},
): PersonAccess {
  if (preview) return { planId: preview, reason: "own-plan", billing: null };
  if (familyPlans.includes("founder")) return { planId: "globetrotter", reason: "founder-family", billing: UNBILLED_PERIOD };
  if (!enforced) return { planId: "globetrotter", reason: "not-sold-yet", billing: null };
  return { planId: "basic", billing: null, ...bought, reason: "own-plan" };
}
