// Where the payment work plugs in, and the only place it has to. Until then
// nobody has bought anything and nothing can be bought.
import type { PersonPlanId, PlanId } from "./plans";
import type { Billing } from "./pricing-copy";

export type BoughtPersonPlan = { planId: PersonPlanId; billing: Billing | null };

// The personal plan each login has bought and still has. A login without one is
// left out, and is then on Basic.
export async function boughtPersonPlans(_userIds: readonly string[]): Promise<Map<string, BoughtPersonPlan>> {
  return new Map();
}

// Where a plan is bought, per billing period: the address behind the main button
// of the plan cards and of the upgrade popup. Null: the button says "Opens soon".
export function checkoutFor(_plan: PlanId | PersonPlanId): Record<Billing, string> | null {
  return null;
}
