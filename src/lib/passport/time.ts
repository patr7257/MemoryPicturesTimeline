// Calendar helpers for the passport. Instants are UTC milliseconds; what counts
// as a day, a week or a month is the Copenhagen one, as for "on this day".
import { CPH_TZ } from "../push/on-this-day";

export const DAY_MS = 86_400_000;

// Made once: a formatter is slow to make, and a ranking asks for many days.
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: CPH_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

// YYYY-MM-DD in Copenhagen, the same day as copenhagenDay gives.
export const dayOf = (ms: number): string => DAY.format(ms);

const utcOf = (day: string): number => Date.parse(`${day}T00:00:00.000Z`);

// The Monday of the week a day falls in, as YYYY-MM-DD.
export function weekOf(day: string): string {
  const ms = utcOf(day);
  const sinceMonday = (new Date(ms).getUTCDay() + 6) % 7;
  return new Date(ms - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

export const nextWeek = (monday: string): string => new Date(utcOf(monday) + 7 * DAY_MS).toISOString().slice(0, 10);

// "2026-12" plus or minus whole months.
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

// The instant a Copenhagen month begins: UTC midnight less one or two hours.
export function monthStart(month: string): number {
  const midnight = utcOf(`${month}-01`);
  const summer = midnight - 2 * 3_600_000;
  return dayOf(summer) === `${month}-01` ? summer : midnight - 3_600_000;
}
