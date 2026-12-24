// How full the app is, how fast it grows and what it costs: the numbers behind
// /admin and the warning mail. Pure, no database access. Months are calendar
// months in Copenhagen, written yyyy-mm.
import { DATABASE_LIMIT_BYTES, formatBytes, GB, planOf, R2_FREE, R2_RATES, USD_TO_DKK } from "./plans";
import { WARN_FROM } from "./usage-bar";

export const WARN_FRACTION = WARN_FROM;
export const FREE_STORAGE_BYTES = R2_FREE.storageGb * GB;

export type MonthRow = { month: string; photos: number; bytes: number };

const MONTH_FORMAT = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Copenhagen", year: "numeric", month: "2-digit" });

export function monthOf(d: Date): string {
  const get = (t: string) => MONTH_FORMAT.formatToParts(d).find((p) => p.type === t)?.value;
  return `${get("year")}-${get("month")}`;
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const shortMonth = (month: string) => MONTH_NAMES[Number(month.slice(5)) - 1];
export const monthLabel = (month: string) => `${shortMonth(month)} ${month.slice(0, 4)}`;

export type GrowthMonth = MonthRow & { totalBytes: number };

// The last n months up to this one, without gaps, each with what was stored at
// its end. Older months only count towards that total.
export function lastMonths(rows: readonly MonthRow[], now: Date, n: number): GrowthMonth[] {
  const current = monthOf(now);
  const first = addMonths(current, 1 - n);
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  let total = rows.filter((r) => r.month < first).reduce((sum, r) => sum + r.bytes, 0);
  return Array.from({ length: n }, (_, i) => {
    const month = addMonths(first, i);
    const row = byMonth.get(month) ?? { month, photos: 0, bytes: 0 };
    total += row.bytes;
    return { ...row, totalBytes: total };
  });
}

const PACE_MONTHS = 3;
const MIN_PACE_MONTHS = 2;

export type Pace = { bytesPerMonth: number; photosPerMonth: number; months: number };

// The average of the last full months (at most three). The running month is left
// out, it is not over. Null before there are two full months to go on.
export function monthlyPace(rows: readonly MonthRow[], now: Date): Pace | null {
  const current = monthOf(now);
  const first = rows.filter((r) => r.photos > 0).map((r) => r.month).sort()[0];
  if (first === undefined) return null;
  const months: string[] = [];
  for (let i = 1; i <= PACE_MONTHS && addMonths(current, -i) >= first; i++) months.push(addMonths(current, -i));
  if (months.length < MIN_PACE_MONTHS) return null;
  const counted = rows.filter((r) => months.includes(r.month));
  const mean = (pick: (r: MonthRow) => number) => counted.reduce((sum, r) => sum + pick(r), 0) / months.length;
  return { bytesPerMonth: mean((r) => r.bytes), photosPerMonth: mean((r) => r.photos), months: months.length };
}

const FAR_MONTHS = 120;

export type Reach =
  | { state: "passed" }
  | { state: "month"; month: string }
  // Nothing was added lately, or it is more than ten years away.
  | { state: "far" }
  | { state: "unknown" };

export function whenReached(totalBytes: number, limitBytes: number, pace: Pace | null, now: Date): Reach {
  if (totalBytes >= limitBytes) return { state: "passed" };
  if (pace === null) return { state: "unknown" };
  if (pace.bytesPerMonth <= 0) return { state: "far" };
  const months = Math.ceil((limitBytes - totalBytes) / pace.bytesPerMonth);
  return months > FAR_MONTHS ? { state: "far" } : { state: "month", month: addMonths(monthOf(now), months) };
}

// month: which price applies. The rate changes inside a month count from the next.
export function r2Rate(month: string): number {
  const rate = R2_RATES.find((r) => r.from <= `${month}-01`) ?? R2_RATES[R2_RATES.length - 1];
  return rate.usdPerGbMonth;
}

// Storage only. Whole gigabytes are billed, the free ones first.
export function r2MonthlyUsd(bytes: number, month: string): number {
  return Math.max(0, Math.ceil(bytes / GB) - R2_FREE.storageGb) * r2Rate(month);
}

export function formatCost(usd: number): string {
  if (usd <= 0) return "0 kr";
  const dkk = usd * USD_TO_DKK;
  return dkk < 1 ? "less than 1 kr" : `about ${new Intl.NumberFormat("en-GB").format(Math.round(dkk))} kr`;
}

export type Projection = { inMonths: number; month: string; bytes: number; photos: number; usd: number };

export function project(totalBytes: number, totalPhotos: number, pace: Pace, now: Date, ahead: readonly number[]): Projection[] {
  return ahead.map((inMonths) => {
    const month = addMonths(monthOf(now), inMonths);
    const bytes = totalBytes + pace.bytesPerMonth * inMonths;
    return { inMonths, month, bytes, photos: Math.round(totalPhotos + pace.photosPerMonth * inMonths), usd: r2MonthlyUsd(bytes, month) };
  });
}

// What every family together may store: the room the plans promise.
export const promisedBytes = (planIds: readonly string[]): number =>
  planIds.reduce((sum, id) => sum + (planOf(id).storageBytes ?? 0), 0);

// The clean axis values from 0 up to at least max, about four steps.
export function axisTicks(max: number, unit = 1): number[] {
  const raw = Math.max(max, unit) / unit / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 5, 10].find((s) => s * power >= raw) ?? 10) * power);
  const count = Math.max(1, Math.ceil(max / unit / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step * unit);
}

export type CapacityFacts = {
  totalBytes: number;
  databaseBytes: number;
  families: { id: string; name: string; planId: string; usedBytes: number }[];
};

export type CapacityWarning = {
  // Stable: the mail is limited per key.
  key: string;
  title: string;
  detail: string;
  // "once" for something that is fine to stay past, "weekly" while it blocks.
  repeat: "once" | "weekly";
};

const percent = (fraction: number) => `${Math.floor(fraction * 100)}%`;

export function capacityWarnings(facts: CapacityFacts): CapacityWarning[] {
  const out: CapacityWarning[] = [];
  const db = facts.databaseBytes / DATABASE_LIMIT_BYTES;
  if (db >= WARN_FRACTION) {
    out.push({
      key: db >= 1 ? "database-full" : "database",
      title: `The database is ${percent(db)} full`,
      detail: `${formatBytes(facts.databaseBytes)} of ${formatBytes(DATABASE_LIMIT_BYTES)}. When it is full nothing new can be saved: move Neon to a paid plan before that.`,
      repeat: "weekly",
    });
  }
  const free = facts.totalBytes / FREE_STORAGE_BYTES;
  if (free >= 1) {
    out.push({
      key: "r2-paid",
      title: "The free photo storage is used up",
      detail: `${formatBytes(facts.totalBytes)} stored, ${formatBytes(FREE_STORAGE_BYTES)} is free. Nothing stops working: Cloudflare bills the rest every month.`,
      repeat: "once",
    });
  } else if (free >= WARN_FRACTION) {
    out.push({
      key: "r2-free",
      title: `${percent(free)} of the free photo storage is used`,
      detail: `${formatBytes(facts.totalBytes)} of ${formatBytes(FREE_STORAGE_BYTES)}. After that Cloudflare bills by the gigabyte: check that a payment card is in place.`,
      repeat: "weekly",
    });
  }
  const filled = facts.families
    .map((f) => ({ ...f, limit: planOf(f.planId).storageBytes }))
    .flatMap((f) => (f.limit === null ? [] : [{ ...f, limit: f.limit, fraction: f.usedBytes / f.limit }]))
    .filter((f) => f.fraction >= WARN_FRACTION)
    .sort((a, b) => b.fraction - a.fraction);
  for (const f of filled) {
    out.push({
      key: `family${f.fraction >= 1 ? "-full" : ""}:${f.id}`,
      title: f.fraction >= 1 ? `${f.name} is full` : `${f.name} has used ${percent(f.fraction)} of its storage`,
      detail: `${formatBytes(f.usedBytes)} of ${formatBytes(f.limit)} on ${planOf(f.planId).name}.${f.fraction >= 1 ? " Its photos stay readable, but it cannot upload more." : ""}`,
      repeat: "weekly",
    });
  }
  return out;
}
