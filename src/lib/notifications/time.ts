// "2 hours ago", and the groups of the page. Pure: `now` comes from the caller and
// is the same on the server and in the browser, so both write the same words.
import { DAY_MS, dayOf } from "../passport/time";
import { CPH_TZ } from "../push/on-this-day";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const SAME_YEAR = new Intl.DateTimeFormat("en-GB", { timeZone: CPH_TZ, day: "numeric", month: "short" });
const OTHER_YEAR = new Intl.DateTimeFormat("en-GB", { timeZone: CPH_TZ, day: "numeric", month: "short", year: "numeric" });

const ago = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

// Whole calendar days in Copenhagen between two instants.
const daysBetween = (at: number, now: number) => Math.round((Date.parse(dayOf(now)) - Date.parse(dayOf(at))) / DAY_MS);

export function timeAgo(at: number, now: number): string {
  // A clock that is a little ahead gives "just now", never "in 2 minutes".
  const passed = Math.max(0, now - at);
  if (passed < MINUTE) return "just now";
  if (passed < HOUR) return ago(Math.floor(passed / MINUTE), "minute");
  if (passed < DAY_MS) return ago(Math.floor(passed / HOUR), "hour");
  const days = Math.max(1, daysBetween(at, now));
  if (days === 1) return "yesterday";
  if (days < 7) return ago(days, "day");
  return (dayOf(at).slice(0, 4) === dayOf(now).slice(0, 4) ? SAME_YEAR : OTHER_YEAR).format(at);
}

export type AgeGroup<T> = { label: "Today" | "This week" | "Earlier"; items: T[] };

// This week is the last seven days, so nothing jumps to Earlier on a Monday.
export function groupByAge<T extends { at: number }>(items: readonly T[], now: number): AgeGroup<T>[] {
  const groups: AgeGroup<T>[] = [
    { label: "Today", items: [] },
    { label: "This week", items: [] },
    { label: "Earlier", items: [] },
  ];
  for (const item of items) {
    const days = daysBetween(item.at, now);
    groups[days <= 0 ? 0 : days < 7 ? 1 : 2].items.push(item);
  }
  return groups.filter((g) => g.items.length > 0);
}
