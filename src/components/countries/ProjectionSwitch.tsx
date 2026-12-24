"use client";

// Flat or globe, in the line above the countries map. A two-option radio group:
// one tab stop, arrows move and select.
import { useRef } from "react";

import { PlanLock } from "@/components/upgrade/PlanLock";
import { useUpgrade } from "@/components/upgrade/useUpgrade";
import { cn } from "@/lib/utils";

import type { MapProjection } from "./useMapProjection";

const OPTIONS: { value: MapProjection; label: string }[] = [
  { value: "mercator", label: "Flat" },
  { value: "globe", label: "Globe" },
];

export function ProjectionSwitch({ value, onChange }: { value: MapProjection; onChange: (p: MapProjection) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const { isLocked, ask, popup } = useUpgrade();
  const locked = (p: MapProjection) => p === "globe" && isLocked("countries_globe");
  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + OPTIONS.length) % OPTIONS.length;
    // An arrow only walks to a locked view; pressing it opens the popup.
    if (!locked(OPTIONS[next].value)) onChange(OPTIONS[next].value);
    buttons.current[next]?.focus();
  }
  return (
    // The border is an inset shadow so both buttons keep the full 44px.
    <>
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
            onClick={() => (locked(o.value) ? ask("countries_globe") : onChange(o.value))}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "flex h-full min-w-11 items-center justify-center gap-1 px-2.5 font-medium transition-colors duration-75",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none",
              checked ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {o.value === "globe" && <PlanLock feature="countries_globe" iconOnly />}
          </button>
        );
      })}
    </div>
    {popup}
    </>
  );
}
