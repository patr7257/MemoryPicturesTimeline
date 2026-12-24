// Which personal plan someone effectively has, and why. Pure. Personal plans are
// not stored, sold or enforced yet: when they are, the person's own plan becomes
// the last answer here and nothing else has to change.
import type { PersonPlanId } from "./plans";
import type { Billing } from "./pricing-copy";

// The period of a plan nobody is billed for: founder access, and a family plan
// set by hand while nothing can be bought. Counted as yearly.
export const UNBILLED_PERIOD: Billing = "yearly";

export type PersonAccess = {
  planId: PersonPlanId;
  // founder-family: free for as long as they are in one.
  // not-sold-yet: there is nothing to buy, so everything is open to everyone.
  reason: "founder-family" | "not-sold-yet";
  // The period the plan runs in; null while they have none.
  billing: Billing | null;
};

// familyPlans: the plan ids of every family the person is in, not only the
// active one.
export function effectivePersonAccess(familyPlans: readonly string[]): PersonAccess {
  return familyPlans.includes("founder")
    ? { planId: "globetrotter", reason: "founder-family", billing: UNBILLED_PERIOD }
    : { planId: "globetrotter", reason: "not-sold-yet", billing: null };
}
