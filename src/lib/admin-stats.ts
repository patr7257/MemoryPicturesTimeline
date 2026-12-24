// Pure shaping for the /admin page. No database access, no machine time zone.
import { formatBytes, PLANS, type PlanId } from "./plans";
import { isFull } from "./quota";

export type FamilyRow = {
  id: string;
  name: string;
  planId: PlanId;
  people: number;
  logins: number;
  vacations: number;
  photos: number;
  usedBytes: number;
  unmeasured: number;
  lastUploadAt: Date | null;
};

// What the overview adds. growthBytes: stored in the last 30 days.
export type AdminFamilyRow = FamilyRow & { growthBytes: number; lastActivityAt: Date | null };

export type FamilyView<T extends FamilyRow = FamilyRow> = T & {
  limitBytes: number | null;
  fraction: number | null;
  overLimit: boolean;
  full: boolean;
  maxPeople: number;
  overPeople: boolean;
  maxVacations: number;
  overVacations: boolean;
};

export function toFamilyView<T extends FamilyRow>(row: T): FamilyView<T> {
  const { storageBytes: limitBytes, maxPeople, maxVacations } = PLANS[row.planId];
  return {
    ...row,
    limitBytes,
    fraction: limitBytes === null ? null : row.usedBytes / limitBytes,
    overLimit: limitBytes !== null && row.usedBytes > limitBytes,
    full: isFull(row.planId, row.usedBytes),
    maxPeople,
    overPeople: row.people > maxPeople,
    maxVacations,
    overVacations: row.vacations > maxVacations,
  };
}

// The fullest first; equal ones by name.
export function byFullness<T extends FamilyRow>(rows: readonly FamilyView<T>[]): FamilyView<T>[] {
  return [...rows].sort((a, b) => (b.fraction ?? 0) - (a.fraction ?? 0) || a.name.localeCompare(b.name, "en"));
}

const COPENHAGEN = "Europe/Copenhagen";

// The calendar date in Copenhagen, whatever the machine's zone is.
function copenhagenDate(d: Date): { y: number; m: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: COPENHAGEN,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), day: get("day") };
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// yyyy-mm-dd of the Monday of d's week, in Europe/Copenhagen.
export function weekStartCopenhagen(d: Date): string {
  const { y, m, day } = copenhagenDate(d);
  const utcMidnight = Date.UTC(y, m - 1, day);
  const sinceMonday = (new Date(utcMidnight).getUTCDay() + 6) % 7;
  return iso(utcMidnight - sinceMonday * 86_400_000);
}

// The Mondays of the last n weeks, newest last.
export function lastWeeks(now: Date, n: number): string[] {
  const current = Date.parse(`${weekStartCopenhagen(now)}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => iso(current - (n - 1 - i) * 7 * 86_400_000));
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: COPENHAGEN,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatDayCopenhagen(d: Date): string {
  return DAY_FORMAT.format(d);
}

export type PlanChange = { ok: true; warning: string | null } | { ok: false; error: string };

export const MEASURE_FIRST = "Measure this family's photos first (pnpm backfill:photo-bytes)";

// Leaving a larger limit for a smaller one is judged on what is stored. With
// unmeasured photos the stored total is a lower bound, so that move is refused.
export function decidePlanChange(
  row: Pick<FamilyRow, "planId" | "usedBytes" | "unmeasured" | "people" | "vacations">,
  next: PlanId,
): PlanChange {
  if (row.planId === next) return { ok: true, warning: null };
  const current = PLANS[row.planId].storageBytes;
  const limit = PLANS[next].storageBytes;
  const shrinks = limit !== null && (current === null || limit < current);
  if (shrinks && row.unmeasured > 0) return { ok: false, error: MEASURE_FIRST };
  const { name, maxPeople, maxVacations } = PLANS[next];
  const over: string[] = [];
  if (row.people > maxPeople) over.push(`${maxPeople} people and this family has ${row.people}`);
  if (row.vacations > maxVacations) over.push(`${maxVacations} vacations and this family has ${row.vacations}`);
  if (limit !== null && row.usedBytes > limit) over.push(`${formatBytes(limit)} and this family stores ${formatBytes(row.usedBytes)}`);
  if (over.length === 0) return { ok: true, warning: null };
  return {
    ok: true,
    warning: `${name} allows ${over.join(", ")}. Everything stays and can be seen, but no more can be added.`,
  };
}
