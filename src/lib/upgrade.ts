// What the upgrade popup says, for a locked feature and for a family's limit. Pure,
// tested. Reads the prices, so client components import only its types.
import type { FamilyLimits, StorageInfo } from "./family-storage";
import { FEATURE_IDS, FEATURES, mayUseFeature, personPlanName, type FeatureId } from "./features";
import type { FamilyLimit } from "./action-result";
import { MAX_UPLOAD_BYTES } from "./keys";
import { checkoutFor } from "./payments";
import type { PersonAccess } from "./person-access";
import { formatBytes, PERSON_PLANS, planOf, PLANS_FOR_SALE, type PersonPlan, type Plan } from "./plans";
import { PAGE_TEXT, PERSON_PLAN_COPY, planCounts, priceView, type Billing, type PriceView } from "./pricing-copy";

export type UpgradeOffer = {
  title: string;
  text: string;
  // The plan that has it, by name; null when none does, or none may be named.
  plan: string | null;
  // What that plan holds.
  list: string[];
  note: string | null;
  // Null where nothing may be sold: in the iPhone app, and to someone who cannot
  // change the family's plan.
  sale: {
    price: Record<Billing, PriceView>;
    checkout: Record<Billing, string> | null;
    paidAction: string;
    checkoutAction: string;
    href: "/settings/subscription" | "/settings/subscription?tab=family";
  } | null;
};

export type LockedOffers = Partial<Record<FeatureId, UpgradeOffer & { plan: string }>>;

const saleOf = (plan: Plan | PersonPlan, href: NonNullable<UpgradeOffer["sale"]>["href"]): UpgradeOffer["sale"] => ({
  price: { monthly: priceView(plan, "monthly"), yearly: priceView(plan, "yearly") },
  checkout: checkoutFor(plan.id),
  paidAction: PAGE_TEXT.notOpenYet,
  checkoutAction: PAGE_TEXT.choosePlan,
  href,
});

// Every feature this person cannot use, with its popup.
export function lockedOffers(access: Pick<PersonAccess, "planId">, inApp: boolean): LockedOffers {
  const out: LockedOffers = {};
  for (const id of FEATURE_IDS) {
    if (mayUseFeature(access, id)) continue;
    const { name, line, plan: planId } = FEATURES[id];
    const plan = PERSON_PLANS.find((p) => p.id === planId)!;
    // Two plans up, the one in between comes along.
    const between = PERSON_PLANS[PERSON_PLANS.indexOf(plan) - 1];
    const others: string[] = PERSON_PLAN_COPY[planId].features.filter((f) => f !== line);
    out[id] = {
      title: name,
      text: `${line}. It is part of ${plan.name}, and you have ${personPlanName(access.planId)}.`,
      plan: plan.name,
      list: between.id === access.planId ? others : [...others, `Everything in ${between.name}`],
      note: null,
      sale: inApp ? null : saleOf(plan, "/settings/subscription"),
    };
  }
  return out;
}

export type LimitedFamily = {
  name: string;
  plan: string | null;
  limits: FamilyLimits;
  storage: StorageInfo | undefined;
  isAdmin: boolean;
  admins: string[];
};

type LimitKind = FamilyLimit["kind"];

const TITLES: Record<LimitKind, string> = {
  plan: "More room for the family",
  people: "The family is full",
  vacations: "No room for more vacations",
  photos: "This vacation is full",
  storage: "The photo storage is full",
};
const STAYS = "Everything that is there stays, and everyone can still see it.";

const limitOf = (plan: Plan, kind: LimitKind): number =>
  ({
    plan: plan.storageBytes ?? Infinity,
    people: plan.maxPeople,
    vacations: plan.maxVacations,
    photos: plan.maxPhotosPerVacation ?? Infinity,
    storage: plan.storageBytes ?? Infinity,
  })[kind];

function holds(plan: Plan, kind: LimitKind): string {
  const n = limitOf(plan, kind);
  if (kind === "plan") return `${planCounts(plan).slice(0, 2).join(", ")} and ${planCounts(plan)[2]}`;
  if (kind === "people") return `${n} family members`;
  if (kind === "vacations") return `${n} vacations`;
  if (kind === "photos") return `${n} photos in each vacation`;
  return `${formatBytes(n)} of photos`;
}

function joinOr(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

// A family's plan stopped someone, or an admin asks what a larger one holds ("plan",
// or a kind that is not full yet). family: null for someone outside it, who is told
// nothing about it.
export function familyOffer(kind: LimitKind, family: LimitedFamily | null, inApp: boolean): UpgradeOffer {
  const base = { title: TITLES[kind], plan: null, list: [], sale: null };
  if (family === null) {
    return { ...base, text: "It belongs to another family, which has no room for more.", note: `${STAYS} Someone in that family can make room.` };
  }
  const current = planOf(family.plan);
  const used = { people: family.limits.people.used, vacations: family.limits.vacations.used, storage: family.storage?.usedBytes ?? 0, photos: 0, plan: 0 }[kind];
  const has = used > 0 ? `, and ${family.name} has ${kind === "storage" ? formatBytes(used) : used}` : "";
  const text = `${current.name} holds ${holds(current, kind)}${has}.`;
  // Asked for before it is full. Storage counts as full when the largest photo does not fit.
  const room = limitOf(current, kind) - used;
  if (kind === "storage" ? room >= MAX_UPLOAD_BYTES : kind !== "photos" && room > 0) base.title = TITLES.plan;
  // The smallest plan with room for one more.
  const next = PLANS_FOR_SALE.find((p) => limitOf(p, kind) > Math.max(used, limitOf(current, kind)));
  if (!next) return { ...base, text, note: `That is the most there is. ${STAYS}` };
  if (inApp) return { ...base, text, note: family.isAdmin ? STAYS : `${STAYS} ${whoManages(family, false)}` };
  return {
    ...base,
    text,
    plan: next.name,
    list: planCounts(next),
    note: family.isAdmin ? STAYS : `${STAYS} ${whoManages(family, true)}`,
    sale: family.isAdmin ? saleOf(next, "/settings/subscription?tab=family") : null,
  };
}

function whoManages({ admins }: LimitedFamily, upgrade: boolean): string {
  if (admins.length === 0) return "The people who run Vacation Timeline manage this family.";
  return upgrade ? `Ask ${joinOr(admins)} to upgrade the family.` : `Ask ${joinOr(admins)}, who can manage the family.`;
}
