"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

import { useFamilySwitch } from "./useFamilySwitch";

export function FamilyChoice({ families, activeId }: { families: { id: string; name: string; people: string }[]; activeId: string | null }) {
  const { pending, change } = useFamilySwitch(families, activeId);
  return (
    <ul aria-label="Families" aria-busy={pending} className="space-y-3">
      {families.map((f) => {
        const on = f.id === activeId;
        return (
          <li key={f.id}>
            <button
              type="button"
              aria-pressed={on}
              disabled={pending}
              onClick={() => change(f.id)}
              className={cn(
                "flex w-full items-center gap-4 rounded-xl border-2 bg-card px-5 py-4 text-left shadow-[0_2px_10px_var(--paper-shadow)] transition-colors",
                on ? "border-primary" : "border-transparent hover:border-border",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-bold break-words">{f.name}</span>
                <span className="mt-0.5 block text-muted-foreground">{f.people || "Nobody yet"}</span>
              </span>
              <span
                aria-hidden
                className={cn("grid size-6 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}
              >
                {on && <Check className="size-4" />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
