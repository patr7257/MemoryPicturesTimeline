// Plan config for family storage limits. Pure data, no database access.

export type PlanId = "free" | "plus" | "max" | "founder";

export type Plan = {
  id: PlanId;
  name: string;
  // null means no limit
  storageBytes: number | null;
  monthlyDkk: number | null;
  yearlyDkk: number | null;
  forSale: boolean;
};

export const GB = 1024 ** 3;

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", storageBytes: 2 * GB, monthlyDkk: 0, yearlyDkk: null, forSale: true },
  plus: { id: "plus", name: "Plus", storageBytes: 50 * GB, monthlyDkk: 19, yearlyDkk: null, forSale: true },
  max: { id: "max", name: "Max", storageBytes: 500 * GB, monthlyDkk: 59, yearlyDkk: null, forSale: true },
  founder: { id: "founder", name: "Founder", storageBytes: null, monthlyDkk: null, yearlyDkk: null, forSale: false },
};

export const PLANS_FOR_SALE: readonly Plan[] = [PLANS.free, PLANS.plus, PLANS.max];

// The prices are not checked against real costs yet; see the pricing issue.
export const PLANS_VERIFIED = false;
export const PRICING_ISSUE_URL = "https://github.com/patr7257/MemoryPicturesTimeline/issues/18";

export const MAX_FAMILY_PEOPLE = 8;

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

const KB = 1024;
const MB = KB * 1024;

export function formatBytes(n: number): string {
  if (n < KB) return `${n} B`;
  // Floor, so a size just under a unit never reads as "1024" of the smaller one.
  if (n < MB) return `${Math.floor(n / KB)} KB`;
  if (n < GB) return `${Math.floor(n / MB)} MB`;
  // Whole gigabytes read without a decimal: "2 GB", not "2.0 GB".
  return `${(n / GB).toFixed(1).replace(/\.0$/, "")} GB`;
}
