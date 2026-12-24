"use client";

// One series over months, as columns or as a line. Drawn with HTML and one SVG
// path, so it follows its width without measuring. Point at it, or focus it and
// use the arrow keys, to read a month; the table below holds every value.
import { useState } from "react";

import { cn } from "@/lib/utils";

export type MonthPoint = {
  month: string;
  // "Dec" under the axis, "Dec 2026" in the tooltip and the table.
  tick: string;
  label: string;
  value: number;
  text: string;
  // An estimate, drawn dashed.
  projected?: boolean;
};

export function MonthChart({
  kind,
  name,
  valueHead,
  points,
  ticks,
  limit,
}: {
  kind: "columns" | "line";
  // Names the chart for a screen reader; the visible heading is the caller's.
  name: string;
  valueHead: string;
  points: MonthPoint[];
  // The axis from 0 up; the last one is the top of the chart.
  ticks: { value: number; text: string }[];
  limit?: { value: number; text: string };
}) {
  const [active, setActive] = useState<number | null>(null);
  const top = ticks[ticks.length - 1].value;
  const n = points.length;
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => Math.min(100, (v / top) * 100);
  const lastReal = points.reduce((last, p, i) => (p.projected ? last : i), 0);
  const path = (from: number, to: number) =>
    points
      .slice(from, to + 1)
      .map((p, i) => `${i === 0 ? "M" : "L"}${x(from + i)} ${100 - y(p.value)}`)
      .join(" ");
  // A label for every month only where they fit.
  const every = n > 12 ? 3 : 1;
  const shown = active === null ? null : points[active];

  function at(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - box.left) / box.width) * n))));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const from = active ?? lastReal;
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(n - 1, to)));
  }

  return (
    <div>
      <div className="flex gap-2 pt-3">
        <div aria-hidden className="relative h-48 w-14 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((t) => (
            <span key={t.value} className="absolute right-0 translate-y-1/2" style={{ bottom: `${y(t.value)}%` }}>
              {t.text}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="group"
            aria-label={`${name}. Use the arrow keys to read each month.`}
            tabIndex={0}
            className="relative h-48 touch-pan-y"
            onPointerMove={at}
            onPointerDown={at}
            onPointerLeave={() => setActive(null)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive(lastReal)}
            onBlur={() => setActive(null)}
            onKeyDown={onKeyDown}
          >
            {ticks.map((t) => (
              <div key={t.value} className="absolute inset-x-0 border-t border-border" style={{ bottom: `${y(t.value)}%` }} />
            ))}
            {limit && (
              <div className="absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground" style={{ bottom: `${y(limit.value)}%` }}>
                <span className="absolute top-1 left-0 bg-card pr-1 text-xs text-muted-foreground">{limit.text}</span>
              </div>
            )}
            {kind === "columns" ? (
              points.map((p, i) => (
                <div
                  key={p.month}
                  className={cn("absolute bottom-0 bg-primary", active !== null && active !== i && "opacity-50")}
                  style={{
                    left: `${x(i)}%`,
                    width: `min(24px, calc(${100 / n}% - 2px))`,
                    height: `${y(p.value)}%`,
                    transform: "translateX(-50%)",
                  }}
                />
              ))
            ) : (
              <>
                <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-primary">
                  <path d={`${path(0, lastReal)} L${x(lastReal)} 100 L${x(0)} 100 Z`} fill="currentColor" opacity="0.1" />
                  <path d={path(0, lastReal)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  {lastReal < n - 1 && (
                    <path d={path(lastReal, n - 1)} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  )}
                </svg>
                {active !== null && <div className="absolute inset-y-0 border-l border-muted-foreground" style={{ left: `${x(active)}%` }} />}
                <div
                  className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
                  style={{ left: `${x(active ?? lastReal)}%`, bottom: `${y(points[active ?? lastReal].value)}%` }}
                />
              </>
            )}
            {active !== null && shown && (
              <div
                className="pointer-events-none absolute -top-2 z-10 border border-border bg-popover px-2.5 py-1.5 text-sm whitespace-nowrap shadow-[0_2px_10px_var(--paper-shadow)]"
                style={{ left: `${x(active)}%`, transform: `translateX(-${Math.round(x(active))}%)` }}
              >
                <p className="font-bold">{shown.text}</p>
                <p className="text-xs text-muted-foreground">
                  {shown.label}
                  {shown.projected && ", estimate"}
                </p>
              </div>
            )}
          </div>
          <div aria-hidden className="relative mt-1.5 h-4 text-xs text-muted-foreground">
            {points.map(
              (p, i) =>
                i % every === 0 && (
                  <span key={p.month} className={cn("absolute -translate-x-1/2", (i / every) % 2 === 1 && "max-sm:hidden")} style={{ left: `${x(i)}%` }}>
                    {p.tick}
                  </span>
                ),
            )}
          </div>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {shown && `${shown.label}${shown.projected ? ", estimate" : ""}: ${shown.text}`}
      </p>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 items-center underline underline-offset-4 pointer-fine:min-h-8">Show as a table</summary>
        <table className="mt-1 w-full max-w-sm border-collapse">
          <caption className="sr-only">{name}</caption>
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th scope="col" className="py-1.5 text-left font-medium">
                Month
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {valueHead}
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.month} className="border-b border-border">
                <th scope="row" className="py-1.5 text-left font-normal">
                  {p.label}
                  {p.projected && " (estimate)"}
                </th>
                <td className="py-1.5 text-right tabular-nums">{p.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
