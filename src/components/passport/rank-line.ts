// The rank timeline: which ranks are behind, and how far the line after each of
// them is filled. Pure.
import type { Rank, RankProgress } from "@/lib/passport/types";

export type RankStop = {
  rank: Rank;
  state: "reached" | "here" | "ahead";
  // 0 to 1: the line from this rank to the next one.
  fill: number;
};

export function rankStops(ranks: readonly Rank[], progress: RankProgress): RankStop[] {
  const at = progress.rank.level;
  return ranks.map((rank) => {
    if (rank.level < at) return { rank, state: "reached", fill: 1 };
    if (rank.level > at) return { rank, state: "ahead", fill: 0 };
    return { rank, state: "here", fill: Math.min(1, Math.max(0, progress.share)) };
  });
}
