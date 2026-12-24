// Plan config for family storage limits. Pure data, no database access.
// Holds the prices: client components must not import this file.
import { GB } from "./format-bytes";

export { formatBytes, GB } from "./format-bytes";

export type PlanId = "free" | "plus" | "max" | "founder";

export type Plan = {
  id: PlanId;
  name: string;
  // null means no limit
  storageBytes: number | null;
  // Everyone in the family, with or without a login.
  maxPeople: number;
  maxVacations: number;
  // null means only the storage limits it.
  maxPhotosPerVacation: number | null;
  monthlyDkk: number | null;
  yearlyDkk: number | null;
  forSale: boolean;
  recommended: boolean;
};

// The first families have every limit of Max (founder below).
const MAX_LIMITS = { storageBytes: 80 * GB, maxPeople: 10, maxVacations: 250, maxPhotosPerVacation: null };

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", storageBytes: 2 * GB, maxPeople: 2, maxVacations: 5, maxPhotosPerVacation: 5, monthlyDkk: 0, yearlyDkk: null, forSale: true, recommended: false },
  plus: { id: "plus", name: "Plus", storageBytes: 20 * GB, maxPeople: 5, maxVacations: 50, maxPhotosPerVacation: null, monthlyDkk: 29, yearlyDkk: 290, forSale: true, recommended: true },
  max: { id: "max", name: "Max", ...MAX_LIMITS, monthlyDkk: 59, yearlyDkk: 590, forSale: true, recommended: false },
  // The first families: the limits of Max, never for sale, and full personal
  // access for everyone in them (person-access.ts).
  founder: { id: "founder", name: "Founder", ...MAX_LIMITS, monthlyDkk: null, yearlyDkk: null, forSale: false, recommended: false },
};

export const PLANS_FOR_SALE: readonly Plan[] = [PLANS.free, PLANS.plus, PLANS.max];

// Personal subscriptions: extra features for one person, in every family they
// are in. Which feature needs which plan: features.ts.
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

// The switch for the personal plans. Off: everybody may use everything and nothing
// looks locked. Turn it on only when all of this is true: a personal plan can be
// bought and cancelled, payments.ts returns what was bought, the sellers' and
// withdrawal terms are public, and it is decided how the iPhone app may show the
// extras. Founder families have everything either way. To look at it before that:
// plan-preview.ts.
export const PERSON_PLANS_ENFORCED: boolean = false;

// Patrick approved the tiers and prices on 2026-12-23, so /subscriptions is public.
export const PLANS_VERIFIED = true;
export const PRICING_ISSUE_URL = "https://github.com/patr7257/MemoryPicturesTimeline/issues/18";

// What the services cost. Read on `https://developers.cloudflare.com/r2/pricing/`
// and `https://neon.com/docs/introduction/plans` on this day.
export const SERVICE_PRICES_CHECKED = "2026-12-24";

// Cloudflare R2, Standard storage, in USD per GB a month. Subscriptions from
// before 2027 keep the old price until the date below (a new one pays the new
// price from 2027-01-01). Newest first.
export const R2_RATES: readonly { from: string; usdPerGbMonth: number }[] = [
  { from: "2027-03-15", usdPerGbMonth: 0.0185 },
  { from: "2000-01-01", usdPerGbMonth: 0.015 },
];

// Free every month. Class A is writing and listing, class B is reading. Whole
// units are billed: 10.1 GB counts as 11. Cloudflare does not say whether a GB
// is 1000 or 1024 based; the app counts in 1024, at most 7% too optimistic.
export const R2_FREE = { storageGb: 10, classA: 1_000_000, classB: 10_000_000 } as const;

// The presigned upload plus the two resized copies finalize stores.
export const R2_WRITES_PER_PHOTO = 3;

// Neon's Free plan: past this, writes fail. The paid plans have no limit and
// cost 0.35 USD per GB a month. To be verified: that the project is on Free.
export const DATABASE_LIMIT_BYTES = 1 * GB;

// A rough exchange rate for the admin cost estimate only, shown as "about".
export const USD_TO_DKK = 7;

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PLANS, v);
}

// An unknown or missing id reads as free.
export function planOf(id: string | null | undefined): Plan {
  return isPlanId(id) ? PLANS[id] : PLANS.free;
}
