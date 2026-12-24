// Which personal plan someone effectively has, and why. Pure. Personal plans are
// not stored, sold or enforced yet: when they are, the person's own plan becomes
// the last answer here and nothing else has to change.
import type { PersonPlanId } from "./plans";

export type PersonAccess = {
  planId: PersonPlanId;
  // founder-family: free for as long as they are in one.
  // not-sold-yet: there is nothing to buy, so everything is open to everyone.
  reason: "founder-family" | "not-sold-yet";
};

// familyPlans: the plan ids of every family the person is in, not only the
// active one.
export function effectivePersonAccess(familyPlans: readonly string[]): PersonAccess {
  return { planId: "globetrotter", reason: familyPlans.includes("founder") ? "founder-family" : "not-sold-yet" };
}
