// The cards of both subscriptions, built once for /subscriptions and for
// Settings. Imports the prices, so server components only.
import { PERSON_PLANS, PLANS_FOR_SALE, type PersonPlanId, type PlanId } from "@/lib/plans";
import { FAMILY_PLAN_LINES, PAGE_TEXT, PERSON_PLAN_COPY, priceView, roomLabel, roomNote, type Billing } from "@/lib/pricing-copy";

import type { SceneId } from "./PlanArt";
import type { FamilyCard, PersonCard } from "./PlanShelves";

const LOOK: Record<Exclude<PlanId, "founder">, { scene: SceneId; layers: number }> = {
  free: { scene: "beach", layers: 0 },
  plus: { scene: "mountains", layers: 2 },
  max: { scene: "islands", layers: 4 },
};

const prices = (p: { monthlyDkk: number | null; yearlyDkk: number | null }) => ({
  monthly: priceView(p, "monthly"),
  yearly: priceView(p, "yearly"),
});

// Where a plan is bought, per billing period. Payment does not exist yet: every
// paid button says so until this answers with addresses.
function checkoutFor(_plan: PlanId | PersonPlanId): Record<Billing, string> | null {
  return null;
}

export const PAID_TEXT = { paidAction: PAGE_TEXT.notOpenYet, checkoutAction: PAGE_TEXT.choosePlan };

export const BILLING_TEXT = {
  billingLegend: PAGE_TEXT.billingLegend,
  monthly: PAGE_TEXT.monthly,
  yearly: PAGE_TEXT.yearly,
};

export function familyCards(): FamilyCard[] {
  return PLANS_FOR_SALE.flatMap((p) =>
    p.id === "founder"
      ? []
      : [
          {
            id: p.id,
            name: p.name,
            line: FAMILY_PLAN_LINES[p.id],
            recommended: p.recommended,
            price: prices(p),
            free: p.monthlyDkk === 0,
            checkout: checkoutFor(p.id),
            room: roomLabel(p),
            roomNote: roomNote(p),
            ...LOOK[p.id],
          },
        ],
  );
}

export function personCards(): PersonCard[] {
  return PERSON_PLANS.map((p) => ({
    id: p.id,
    name: p.name,
    recommended: p.recommended,
    price: prices(p),
    free: p.monthlyDkk === 0,
    checkout: checkoutFor(p.id),
    ...PERSON_PLAN_COPY[p.id],
  }));
}
