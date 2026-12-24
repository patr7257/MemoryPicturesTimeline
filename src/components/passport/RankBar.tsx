import type { RankProgress } from "@/lib/passport/types";
// Relative: vitest runs without the @/ alias.
import { RANKS } from "../../lib/passport/ranks";
import { formatXp } from "./race";
import { RankEmblem } from "./RankEmblem";

export function RankBar({
  progress,
  celebrate,
  onOpen,
}: {
  progress: RankProgress;
  // A rank this device has not seen before.
  celebrate: boolean;
  onOpen: () => void;
}) {
  const { rank, next } = progress;
  const toNext = next ? `${formatXp(progress.xpToNext)} XP to ${next.name}` : "The highest rank there is";
  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid h-13 w-full grid-cols-[auto_1fr] items-center gap-x-3 text-left"
    >
      <RankEmblem key={rank.level} level={rank.level} celebrate={celebrate} className="size-12" />
      <span className="min-w-0">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-hand text-[1.6rem]/7 font-bold">{rank.name}</span>
          <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{formatXp(progress.xp)} XP</span>
        </span>
        <span className="block h-1.5 overflow-hidden bg-border">
          <span
            className="block h-full origin-left bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none"
            style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress.share)).toFixed(4)})` }}
          />
        </span>
        <span className="mt-0.5 block text-[13px]/4 text-muted-foreground tabular-nums">
          {celebrate ? (
            <strong className="text-primary">{`New rank, ${rank.level} of ${RANKS.length}! ${toNext}`}</strong>
          ) : (
            <>
              <strong className="text-foreground">{`Rank ${rank.level} of ${RANKS.length}`}</strong>
              {`, ${next ? toNext : "the highest there is"}`}
            </>
          )}
        </span>
      </span>
    </button>
  );
}
