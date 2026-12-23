// Plan config for family storage limits. Pure data, no database access.
// Holds the prices: client components must not import this file.
import { GB } from "./format-bytes";

export { MAX_FAMILY_PEOPLE } from "./family-cap";
export { formatBytes, GB } from "./format-bytes";

export type PlanId = "free" | "plus" | "max" | "founder";

export type Plan = {
  id: PlanId;
  name: string;
  // null means no limit
  storageBytes: number | null;
  // Counts for the free plan; null means only the storage limits it. Shown on
  // /subscriptions; the upload and create checks do not read them yet.
  maxVacations: number | null;
  maxPhotosPerVacation: number | null;
  monthlyDkk: number | null;
  yearlyDkk: number | null;
  forSale: boolean;
  recommended: boolean;
};

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", storageBytes: 2 * GB, maxVacations: 10, maxPhotosPerVacation: 5, monthlyDkk: 0, yearlyDkk: null, forSale: true, recommended: false },
  plus: { id: "plus", name: "Plus", storageBytes: 50 * GB, maxVacations: null, maxPhotosPerVacation: null, monthlyDkk: 29, yearlyDkk: 290, forSale: true, recommended: true },
  max: { id: "max", name: "Max", storageBytes: 200 * GB, maxVacations: null, maxPhotosPerVacation: null, monthlyDkk: 59, yearlyDkk: 590, forSale: true, recommended: false },
  founder: { id: "founder", name: "Founder", storageBytes: null, maxVacations: null, maxPhotosPerVacation: null, monthlyDkk: null, yearlyDkk: null, forSale: false, recommended: false },
};

export const PLANS_FOR_SALE: readonly Plan[] = [PLANS.free, PLANS.plus, PLANS.max];

// Personal subscriptions: extra features for one person, in every family they
// are in. Not stored or enforced yet; nobody is locked out of anything.
export type PersonPlanId = "basic" | "explorer" | "globetrotter";

export type PersonPlan = {
  id: PersonPlanId;
  name: string;
  monthlyDkk: number;
  yearlyDkk: number | null;
  recommended: boolean;
};

export const PERSON_PLANS: readonly PersonPlan[] = [
  { id: "basic", name: "Basic", monthlyDkk: 0, yearlyDkk: null, recommended: false },
  { id: "explorer", name: "Explorer", monthlyDkk: 19, yearlyDkk: 190, recommended: true },
  { id: "globetrotter", name: "Globetrotter", monthlyDkk: 39, yearlyDkk: 390, recommended: false },
];

// Patrick approved the tiers and prices on 2026-12-23, so /subscriptions is public.
export const PLANS_VERIFIED = true;
export const PRICING_ISSUE_URL = "https://github.com/patr7257/MemoryPicturesTimeline/issues/18";

export const R2_USD_PER_GB_MONTH = 0.015;

// A rough exchange rate for the admin cost estimate only, shown as "about".
export const USD_TO_DKK = 7;

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PLANS, v);
}

// An unknown or missing id reads as free.
export function planOf(id: string | null | undefined): Plan {
  return isPlanId(id) ? PLANS[id] : PLANS.free;
}
