// The family race: order, places and how far everyone is along the road. Pure.
import type { RankingRow } from "@/lib/passport/types";

export type RaceMode = "all" | "week";
export type Racer = { row: RankingRow; place: number; score: number; share: number };

export function race(ranking: readonly RankingRow[], mode: RaceMode): Racer[] {
  const score = (r: RankingRow) => (mode === "week" ? r.weekXp : r.xp);
  const sorted = [...ranking].sort((a, b) => score(b) - score(a) || b.xp - a.xp);
  const top = Math.max(1, sorted.length > 0 ? score(sorted[0]) : 1);
  const racers: Racer[] = [];
  sorted.forEach((row, i) => {
    const before = racers[i - 1];
    // The same score is the same place.
    const place = before && before.score === score(row) ? before.place : i + 1;
    racers.push({ row, place, score: score(row), share: score(row) / top });
  });
  return racers;
}

export function travellerOfTheWeek(ranking: readonly RankingRow[]): RankingRow | null {
  const first = race(ranking, "week")[0];
  return first && first.score > 0 ? first.row : null;
}

const nf = new Intl.NumberFormat("en-US");
export const formatXp = (n: number) => nf.format(n);

// "2,680 XP behind Inger, 1,130 ahead of Emil."
export function raceSummary(racers: readonly Racer[]): string | null {
  const i = racers.findIndex((r) => r.row.isViewer);
  if (i < 0 || racers.length < 2) return null;
  const parts: string[] = [];
  const ahead = racers[i - 1];
  const behind = racers[i + 1];
  if (ahead) {
    const gap = ahead.score - racers[i].score;
    parts.push(gap > 0 ? `${formatXp(gap)} XP behind ${ahead.row.name}` : `level with ${ahead.row.name}`);
  }
  if (behind) {
    const gap = racers[i].score - behind.score;
    parts.push(gap > 0 ? `${formatXp(gap)} XP ahead of ${behind.row.name}` : `level with ${behind.row.name}`);
  }
  const text = parts.join(", ");
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}
