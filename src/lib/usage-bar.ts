// How full a family's plan is, in words and as a bar. Pure. The limits come from
// plans.ts through the callers.
import { formatBytes } from "./format-bytes";

export type UsageLevel = "ok" | "near" | "full";

// From here on the bar warns.
export const WARN_FROM = 0.8;

export function usageOf(used: number, limit: number): { percent: number; label: string; level: UsageLevel } {
  const share = limit > 0 ? used / limit : 1;
  // Rounded down: 99.9% is not full.
  const percent = Math.min(100, Math.floor(share * 100));
  return {
    percent,
    label: used > 0 && percent === 0 ? "under 1%" : `${percent}%`,
    level: share >= 1 ? "full" : share >= WARN_FROM ? "near" : "ok",
  };
}

// "12 of 50 GB", or "16 MB of 50 GB" when the units differ.
export function bytesOf(usedBytes: number, limitBytes: number): string {
  const used = formatBytes(usedBytes);
  const limit = formatBytes(limitBytes);
  const [amount, unit] = used.split(" ");
  return `${limit.endsWith(` ${unit}`) ? amount : used} of ${limit}`;
}
