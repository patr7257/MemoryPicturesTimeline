"use client";

// The ranks from left to right on one line, filled up to the person's XP. All of
// them fit from lg up; below that the strip scrolls sideways and opens with the
// current rank in the middle.
import { useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { Rank, RankProgress } from "@/lib/passport/types";
// Relative: vitest runs without the @/ alias.
import { useScrollEdges } from "../../lib/use-scroll-edges";
import { cn } from "../../lib/utils";
import { formatXp } from "./race";
import { rankStops, type RankStop } from "./rank-line";
import { RankEmblem } from "./RankEmblem";

// From the middle of an emblem to its wax edge.
const edgeOf = (stop: RankStop) => (stop.state === "here" ? "1.8rem" : "1.375rem");

// Over the strip where there is more to see, level with the emblems.
const more = "absolute top-10 flex h-16 w-14 items-center from-card from-40% to-transparent text-foreground";

export function RankTimeline({
  ranks,
  progress,
  hereLabel,
}: {
  ranks: readonly Rank[];
  progress: RankProgress;
  // "You are here", or whose passport it is.
  hereLabel: string;
}) {
  const strip = useRef<HTMLOListElement>(null);
  const { edges, page } = useScrollEdges(strip, ranks.length);
  const stops = rankStops(ranks, progress);
  const { level } = progress.rank;

  // Moves the strip alone: scrollIntoView would move the page as well.
  useLayoutEffect(() => {
    const el = strip.current;
    const here = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && here) el.scrollLeft = here.offsetLeft - (el.clientWidth - here.offsetWidth) / 2;
  }, [level]);

  return (
    <div className="relative -mx-4 mt-2">
      <ol
        ref={strip}
        // Safari drops the list for a screen reader when it has no markers.
        role="list"
        aria-label="Ranks, from the first to the highest"
        // Reachable with the keyboard only while there is something to scroll.
        tabIndex={edges.start || edges.end ? 0 : undefined}
        className="relative flex overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:thin]"
      >
        {stops.map((stop, i) => {
          const { rank, state, fill } = stop;
          const here = state === "here";
          const next = stops[i + 1];
          return (
            <li
              key={rank.level}
              aria-current={here ? "step" : undefined}
              className="flex min-w-26 flex-1 flex-col items-center text-center lg:min-w-0"
            >
              <span className="flex h-10 max-w-full items-end pb-1">
                {here && (
                  <span className="line-clamp-2 bg-primary px-2 py-0.5 text-xs/tight font-bold wrap-anywhere text-primary-foreground">{hereLabel}</span>
                )}
              </span>
              <span className="relative flex h-16 w-full items-center justify-center">
                {next && (
                  <span
                    aria-hidden
                    className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-border"
                    style={{ left: `calc(50% + ${edgeOf(stop)})`, right: `calc(-50% + ${edgeOf(next)})` }}
                  >
                    <span className="block h-full origin-left bg-primary" style={{ transform: `scaleX(${fill.toFixed(4)})` }} />
                  </span>
                )}
                <RankEmblem level={rank.level} reached={state !== "ahead"} className={here ? "size-16" : "size-12"} />
              </span>
              <span
                className={cn(
                  "mt-1.5 font-hand font-bold",
                  here ? "text-2xl/6" : "text-lg/6",
                  state === "ahead" && "text-muted-foreground",
                )}
              >
                <span className="sr-only">{`Rank ${rank.level}: `}</span>
                <span>{rank.name}</span>
              </span>
              <span className={cn("mt-0.5 text-[13px]/tight tabular-nums lg:text-xs/tight xl:text-[13px]/tight", here ? "font-bold" : "text-muted-foreground")}>
                {rank.xpFrom === 0 ? "From the start" : `From ${formatXp(rank.xpFrom)} XP`}
              </span>
              {!here && <span className="sr-only">{state === "reached" ? "Reached" : "Not reached yet"}</span>}
            </li>
          );
        })}
      </ol>
      {/* For the eye and the pointer: the strip itself scrolls with a finger and the arrow keys. */}
      {edges.start && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => page(-1)} className={cn(more, "left-0 justify-start bg-linear-to-r pl-1")}>
          <ChevronLeft className="size-6" />
        </button>
      )}
      {edges.end && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => page(1)} className={cn(more, "right-0 justify-end bg-linear-to-l pr-1")}>
          <ChevronRight className="size-6" />
        </button>
      )}
    </div>
  );
}
