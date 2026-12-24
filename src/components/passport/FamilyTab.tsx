"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";

import type { RankingRow } from "@/lib/passport/types";
import { cn } from "@/lib/utils";
import { formatXp, race, raceSummary, travellerOfTheWeek, type RaceMode } from "./race";

const MODES: { key: RaceMode; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "week", label: "This week" },
];

function Dot({ row, className }: { row: RankingRow; className: string }) {
  return (
    <span
      className={cn("grid place-items-center rounded-full font-extrabold text-white", className)}
      style={{ backgroundColor: row.color }}
      aria-hidden
    >
      {/* A soft edge keeps the letter readable on the light colours. */}
      <span className="[text-shadow:0_0_3px_rgb(0_0_0/0.65)]">{row.name.trim().charAt(0).toLocaleUpperCase("en-US") || "?"}</span>
    </span>
  );
}

export function FamilyTab({ ranking }: { ranking: RankingRow[] }) {
  const [mode, setMode] = useState<RaceMode>("all");
  const racers = race(ranking, mode);
  const best = travellerOfTheWeek(ranking);
  const summary = raceSummary(racers);

  if (ranking.length === 0) {
    return <p className="py-10 text-center text-muted-foreground">There is nobody in this family yet.</p>;
  }
  return (
    <div className="mx-auto max-w-2xl">
      {best && (
        <p className="mb-4 flex items-center gap-3.5 bg-accent p-3.5">
          <Dot row={best} className="size-13 shrink-0 text-2xl" />
          <span className="min-w-0">
            <span className="block font-hand text-[1.7rem]/7 font-bold wrap-anywhere">
              {best.isViewer ? "You are" : `${best.name} is`} traveller of the week
            </span>
            <span className="text-[15px] tabular-nums">+{formatXp(best.weekXp)} XP in the last seven days</span>
          </span>
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="font-hand text-3xl/8 font-bold">The family race</h2>
        <div role="group" aria-label="Time" className="flex border border-border bg-muted">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={mode === m.key}
              onClick={() => setMode(m.key)}
              className="h-11 px-3 text-sm font-bold text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground"
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {/* The dots ride on full-width layers that reach past the edge. */}
      <ol className="mt-2 overflow-x-clip">
        {racers.map(({ row, place, score, share }) => (
          <motion.li key={row.personId} layout="position" transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
            <Link
              href={row.isViewer ? "/passport" : `/passport?person=${row.personId}`}
              className={cn(
                "grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-1 border-b border-border px-2 pt-2.5 pb-1 hover:bg-card",
                row.isViewer && "bg-card",
              )}
            >
              <span className="font-hand text-3xl font-bold text-primary">
                <span className="sr-only">Place </span>
                {place}
              </span>
              <span className="min-w-0">
                <span className="block font-extrabold leading-tight wrap-anywhere">{row.isViewer ? "You" : row.name}</span>
                <span className="block text-[13px]/tight text-muted-foreground tabular-nums">
                  {row.rank.name}, {row.countries} {row.countries === 1 ? "country" : "countries"}
                </span>
              </span>
              <span className="font-extrabold tabular-nums">
                {mode === "week" && score > 0 && "+"}
                {formatXp(score)} XP
              </span>
              <span className="relative col-span-3 mr-8 h-9" aria-hidden>
                <span className="absolute top-[17px] -right-8 left-1 border-t-2 border-dotted border-muted-foreground/50" />
                <span
                  className="absolute inset-0 transition-transform duration-700 ease-out motion-reduce:transition-none"
                  style={{ transform: `translateX(${(share * 94).toFixed(2)}%)` }}
                >
                  <Dot row={row} className="mt-0.5 size-8 text-[15px] shadow-[0_0_0_3px_var(--background)]" />
                </span>
              </span>
            </Link>
          </motion.li>
        ))}
      </ol>
      <p className="mt-3 text-[15px] text-muted-foreground tabular-nums">
        {summary ?? "Invite your family, and the race is on."}
      </p>
    </div>
  );
}
