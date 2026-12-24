// Words and rules for /subscriptions. Pure, so it is unit tested. Every number
// comes from plans.ts; nothing is typed into a sentence here.
import { isSuperAdmin, type Viewer } from "./access-policy";
import { MAX_FAMILY_PEOPLE, formatBytes, type PersonPlanId, type Plan, type PlanId } from "./plans";

// Verified numbers are public. Until then only a signed-in super admin sees the page.
export function pricingVisible(verified: boolean, viewer: Viewer | null): boolean {
  if (verified) return true;
  return viewer !== null && isSuperAdmin(viewer);
}

export type Billing = "monthly" | "yearly";

export type PriceView = { amount: string; per: string; note: string | null };

// What a card shows for the chosen billing period. A free plan reads the same in both.
export function priceView(plan: { monthlyDkk: number | null; yearlyDkk: number | null }, billing: Billing): PriceView {
  if (plan.monthlyDkk === null) return { amount: "Not for sale", per: "", note: null };
  if (plan.monthlyDkk === 0) return { amount: "0 kr", per: "", note: null };
  if (billing === "yearly" && plan.yearlyDkk !== null) {
    const saved = plan.monthlyDkk * 12 - plan.yearlyDkk;
    return {
      amount: `${plan.yearlyDkk} kr`,
      per: "a year",
      note: saved > 0 ? `${saved} kr less than paying monthly` : null,
    };
  }
  return { amount: `${plan.monthlyDkk} kr`, per: "a month", note: null };
}

// The headline of a family card: counts on the free plan, storage on the others.
export function roomLabel(plan: Plan): string {
  if (plan.maxVacations !== null) return `${plan.maxVacations} vacations`;
  return plan.storageBytes === null ? "No limit" : formatBytes(plan.storageBytes);
}

export function roomNote(plan: Plan): string {
  if (plan.maxPhotosPerVacation !== null) return `with ${plan.maxPhotosPerVacation} photos in each`;
  return "of photos, in as many vacations as you like";
}

export function familySizeLine(): string {
  return `Up to ${MAX_FAMILY_PEOPLE} people in a family`;
}

export const FAMILY_PLAN_LINES: Record<Exclude<PlanId, "founder">, string> = {
  free: "Enough to try it with the trips you talk about most.",
  plus: "Room for the whole story of every trip, for the whole family.",
  max: "For the family that never deletes a photo.",
};

export type StampId = "timeline" | "photo-map" | "slideshow" | "countries" | "this-day" | "wishlist" | "globe" | "together" | "projector";

export type PersonPlanCopy = { line: string; stamps: StampId[]; includes: string | null; features: string[] };

export const PERSON_PLAN_COPY: Record<PersonPlanId, PersonPlanCopy> = {
  basic: {
    line: "Everything you need to share trips with your family.",
    stamps: ["timeline", "photo-map", "slideshow"],
    includes: null,
    features: ["Timeline, vacations and notes", "Photo map and vacation globe", "Photo and vacation slideshows"],
  },
  explorer: {
    line: "Your own map of everywhere you have been.",
    stamps: ["countries", "this-day", "wishlist"],
    includes: "Everything in Basic, plus:",
    features: [
      "Countries page, filled in from your vacations",
      "The year and a private note for each country",
      "A wishlist without a limit",
      "On this day reminders",
    ],
  },
  globetrotter: {
    line: "See the world together, in three dimensions.",
    stamps: ["globe", "together", "projector"],
    includes: "Everything in Explorer, plus:",
    features: ["Your countries on a 3D globe", "Several people on one map, a colour each", "The 3D projector slideshow"],
  },
};

export const PRICING_FAQ: { q: string; a: string }[] = [
  {
    q: "Do I need both?",
    a: "No. A family subscription gives everyone in the family more room for photos. A personal one gives you extra features. Take either, both or neither.",
  },
  {
    q: "Who pays for the family?",
    a: "One person pays once for the whole family. It costs the same however many of you there are.",
  },
  {
    q: "What happens when the family's room is full?",
    a: "New photos cannot be added until there is room again. All the photos already there stay and remain visible.",
  },
  {
    q: "What happens if I stop paying?",
    a: "You keep what you paid for until the period ends. After that your extras switch off, and a family above the free size becomes read-only. Nothing is deleted without long notice.",
  },
  {
    q: "What happens if someone deletes their account?",
    a: "The family stays, and that person chooses whether their photos stay too. If they are the family's last admin, the whole family is deleted, with all its vacations and photos.",
  },
];

// Every other visible string on the page. The page holds no English literal of its own.
export const PAGE_TEXT = {
  title: "Subscriptions",
  intro: "Vacation Timeline is free to use. Pay only if the family needs more room for photos, or if you want a few extras of your own.",
  billingLegend: "How often you pay",
  monthly: "Monthly",
  yearly: "Yearly",
  recommended: "Recommended",
  familyHeading: "Room for the family's photos",
  familyIntro: "One subscription covers the whole family.",
  personHeading: "Extras for you",
  personIntro: "Follows you into every family you are in.",
  freeAction: "Create account",
  freeActionSignedIn: "Go to your timeline",
  notOpenYet: "Opens soon",
  backupHeading: "For the fun of it, not for backup",
  backupText:
    "Vacation Timeline is made for showing and enjoying your photos together. It is not a backup of your pictures or your memories, so always keep the originals somewhere else.",
  faqHeading: "Questions",
  placeholderNotice: "Only super admins can see this page. The prices are proposals and nothing can be bought yet.",
  placeholderLink: "The pricing issue",
  backToApp: "Back to the app",
  signIn: "Sign in",
  choosePlan: "Choose",
} as const;
