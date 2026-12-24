"use client";

// Flat or globe, in the line above the countries map. A two-option radio group:
// one tab stop, arrows move and select.
import { useRef } from "react";

import { cn } from "@/lib/utils";

import type { MapProjection } from "./useMapProjection";

const OPTIONS: { value: MapProjection; label: string }[] = [
  { value: "mercator", label: "Flat" },
  { value: "globe", label: "Globe" },
];

export function ProjectionSwitch({ value, onChange }: { value: MapProjection; onChange: (p: MapProjection) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + OPTIONS.length) % OPTIONS.length;
    onChange(OPTIONS[next].value);
    buttons.current[next]?.focus();
  }
  return (
    // The border is an inset shadow so both buttons keep the full 44px.
    <div
      role="radiogroup"
      aria-label="Map view"
      className="flex h-11 shrink-0 bg-card text-sm shadow-[inset_0_0_0_1px_var(--input)] md:pointer-fine:h-8 md:pointer-fine:text-xs"
    >
      {OPTIONS.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "h-full min-w-11 px-2.5 font-medium transition-colors duration-75",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none",
              checked ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
