// The ten ranks. Pure.
import type { Rank, RankProgress } from "./types";

export const RANKS: readonly Rank[] = (
  [
    ["Daydreamer", 0],
    ["Day Tripper", 250],
    ["Weekender", 750],
    ["Backpacker", 1500],
    ["Wanderer", 3000],
    ["Voyager", 5000],
    ["Pathfinder", 8000],
    ["Navigator", 12000],
    ["World Traveller", 18000],
    ["Living Legend", 25000],
  ] as const
).map(([name, xpFrom], i) => ({ level: i + 1, name, xpFrom }));

export const rankFor = (xp: number): Rank => RANKS.findLast((r) => xp >= r.xpFrom) ?? RANKS[0];

export function rankProgress(xp: number): RankProgress {
  const rank = rankFor(xp);
  const next = RANKS.find((r) => r.level === rank.level + 1) ?? null;
  return {
    xp,
    rank,
    next,
    xpToNext: next ? next.xpFrom - xp : 0,
    share: next ? (xp - rank.xpFrom) / (next.xpFrom - rank.xpFrom) : 1,
  };
}
