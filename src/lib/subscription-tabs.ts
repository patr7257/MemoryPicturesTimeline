// The two tabs of /settings/subscription, what their badges say and which cards
// are marked. Pure.
import { UNBILLED_PERIOD, type PersonAccess } from "./person-access";
import { PERSON_PLANS, planOf, PLANS_FOR_SALE } from "./plans";
import type { Billing } from "./pricing-copy";

export const SUBSCRIPTION_TABS = [
  { id: "personal", label: "Personal features" },
  { id: "family", label: "Family storage" },
] as const;
export type SubscriptionTab = (typeof SUBSCRIPTION_TABS)[number]["id"];

export function parseSubscriptionTab(raw: string | null | undefined): SubscriptionTab {
  return SUBSCRIPTION_TABS.find((t) => t.id === raw)?.id ?? "personal";
}

export const subscriptionAddress = (tab: SubscriptionTab): string =>
  tab === "personal" ? "/settings/subscription" : `/settings/subscription?tab=${tab}`;

export type ActivePlan = {
  // On the tab and at the top of it, always.
  badge: string;
  // The card that carries "Active"; null when none does.
  cardId: string | null;
  // The period that card is active in; null for a plan that costs nothing and
  // so has none.
  billing: Billing | null;
  // Where they stand among the cards: nothing up to here is recommended.
  levelId: string | null;
};

// While nothing is sold everyone has everything, but nobody has a plan: the
// badge says so and no card is marked as if it had been bought.
export function activePersonPlan(access: PersonAccess): ActivePlan {
  if (access.reason === "not-sold-yet") return { badge: "All open", cardId: null, billing: null, levelId: access.planId };
  const name = PERSON_PLANS.find((p) => p.id === access.planId)?.name ?? access.planId;
  return { badge: name, cardId: access.planId, billing: access.billing, levelId: access.planId };
}

// plan: the plan id of the active family, null for someone in none. A plan that
// is not for sale has no card of its own: the one with the same room is theirs.
export function activeFamilyPlan(family: { plan: string | null } | null): ActivePlan {
  if (family === null) return { badge: "No family", cardId: null, billing: null, levelId: null };
  const plan = planOf(family.plan);
  const card = plan.forSale ? plan : PLANS_FOR_SALE.find((p) => p.storageBytes === plan.storageBytes);
  const id = card?.id ?? null;
  return { badge: plan.name, cardId: id, billing: plan.monthlyDkk === 0 ? null : UNBILLED_PERIOD, levelId: id };
}

// What the cards carry. "Active" on the one plan in the one period they have it
// in. "Recommended" only above what they have. Cards come smallest first.
export function markCards<T extends { id: string; recommended: boolean }>(
  cards: readonly T[],
  active: ActivePlan,
): (T & { active: Record<Billing, boolean> })[] {
  const level = cards.findIndex((c) => c.id === active.levelId);
  const on = (id: string, billing: Billing) => id === active.cardId && (active.billing ?? billing) === billing;
  return cards.map((c, i) => ({
    ...c,
    recommended: c.recommended && i > level,
    active: { monthly: on(c.id, "monthly"), yearly: on(c.id, "yearly") },
  }));
}
