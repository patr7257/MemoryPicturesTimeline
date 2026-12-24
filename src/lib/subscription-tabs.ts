// The two tabs of /settings/subscription, what their badges say and which cards
// are marked. Pure.
import type { PersonAccess } from "./person-access";
import { PERSON_PLANS, planOf, PLANS_FOR_SALE } from "./plans";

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
  // Where they stand among the cards: nothing up to here is recommended.
  levelId: string | null;
};

// While nothing is sold everyone has everything, but nobody has a plan: the
// badge says so and no card is marked as if it had been bought.
export function activePersonPlan(access: PersonAccess): ActivePlan {
  if (access.reason === "not-sold-yet") return { badge: "All open", cardId: null, levelId: access.planId };
  const name = PERSON_PLANS.find((p) => p.id === access.planId)?.name ?? access.planId;
  return { badge: name, cardId: access.planId, levelId: access.planId };
}

// plan: the plan id of the active family, null for someone in none. A plan that
// is not for sale has no card; it stands where the biggest one with the same
// room does.
export function activeFamilyPlan(family: { plan: string | null } | null): ActivePlan {
  if (family === null) return { badge: "No family", cardId: null, levelId: null };
  const plan = planOf(family.plan);
  if (plan.forSale) return { badge: plan.name, cardId: plan.id, levelId: plan.id };
  const same = PLANS_FOR_SALE.find((p) => p.storageBytes === plan.storageBytes);
  return { badge: plan.name, cardId: null, levelId: same?.id ?? null };
}

// "Recommended" only on a card above what they have. Cards come smallest first.
export function recommendAbove<T extends { id: string; recommended: boolean }>(cards: readonly T[], active: ActivePlan): T[] {
  const level = cards.findIndex((c) => c.id === active.levelId);
  return cards.map((c, i) => ({ ...c, recommended: c.recommended && i > level }));
}
