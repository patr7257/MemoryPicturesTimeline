// Words and rules for /pricing. Pure, so it is unit tested. Every number
// comes from plans.ts; nothing is typed into a sentence here.
import { isSuperAdmin, type Viewer } from "./access-policy";
import { MAX_FAMILY_PEOPLE, formatBytes, type Plan } from "./plans";

// Verified numbers are public. Until then only a signed-in super admin sees the page.
export function pricingVisible(verified: boolean, viewer: Viewer | null): boolean {
  if (verified) return true;
  return viewer !== null && isSuperAdmin(viewer);
}

export const PRICING_FAQ: { q: string; a: string }[] = [
  {
    q: "Who pays?",
    a: "Anyone in the family can pay, once, for the whole family. Nobody pays per person.",
  },
  {
    q: "What happens when the storage is full?",
    a: "New photos cannot be added until there is room again or the family moves to a bigger plan. All the photos already there stay and remain visible.",
  },
  {
    q: "What happens if a family stops paying?",
    a: "The family becomes read-only at the free size. Nothing is deleted without long notice.",
  },
];

// A plan without a limit says so.
export function storageLabel(plan: Plan): string {
  if (plan.storageBytes === null) return "No limit";
  return formatBytes(plan.storageBytes);
}

export function monthlyLabel(plan: Plan): string | null {
  return plan.monthlyDkk === null ? null : `${plan.monthlyDkk} kr a month`;
}

// Only when a yearly price is set.
export function yearlyLabel(plan: Plan): string | null {
  return plan.yearlyDkk === null ? null : `${plan.yearlyDkk} kr a year`;
}

export function familySizeLine(): string {
  return `Up to ${MAX_FAMILY_PEOPLE} people in a family`;
}

export const PRICING_INTRO = "Pick how much room your family's photos have.";

// Every other visible string on the page. The page holds no English literal of its own.
export const PAGE_TEXT = {
  title: "Plans",
  planStorageNote: "of photos for the family",
  includedHeading: "Every plan includes",
  faqHeading: "Questions",
  placeholderNotice: "These numbers are placeholders and this page is hidden from everyone else.",
  placeholderLink: "The pricing issue",
  appLine: "Plans will be bought in the iPhone app, which is on its way.",
  backToApp: "Back to the app",
  signIn: "Sign in",
} as const;

export const PAYER_LINE = "One person pays for the family";

// Only what docs/free-vs-premium.md marks built AND free, worded so no line reads as a premium row.
export const INCLUDED_FEATURES: string[] = [
  "The timeline, vacations and scrapbook vacation pages",
  "Notes on vacations and photos, and captions",
  "Setting the date and place of a photo by hand",
  "Tagging people, and filtering by family or person",
  "Sharing a vacation with people who were not on it",
  "Several families in one app, each private to its own people",
  "A map of your photos and the vacation globe",
  "A slideshow of your photos",
  "A map of visited countries",
  "Sign-in with a passkey, no passwords",
  "Installing the app on your home screen",
];
