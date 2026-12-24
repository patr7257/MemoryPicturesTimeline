"use client";

// The arrows of a scroll area, 36px on a mouse and 44px on touch.
// ScrollArrow is pinned to one end, over a soft fade so whatever
// slides under it never looks cut by the button. Rendered only when there is
// more in that direction. Out of the tab order (keyboard users move through
// the items themselves, which scroll into view), but a real button with a
// name for pointer and screen reader users.
// SideArrow has its own place beside a sideways strip and is always there.
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS = { up: ChevronUp, down: ChevronDown, left: ChevronLeft, right: ChevronRight };

const PLACE = {
  up: "inset-x-0 top-0 h-14 items-start justify-center bg-linear-to-b",
  down: "inset-x-0 bottom-0 h-14 items-end justify-center bg-linear-to-t",
  left: "inset-y-0 left-0 w-16 items-center justify-start bg-linear-to-r",
  right: "inset-y-0 right-0 w-16 items-center justify-end bg-linear-to-l",
};

const ROUND =
  "grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground shadow-[0_2px_8px_var(--paper-shadow)] transition-colors pointer-coarse:size-11";

// At its end it is muted and does nothing, but stays a button, so a keyboard
// that was on it keeps its place.
export function SideArrow({
  direction,
  label,
  atEnd,
  onPress,
}: {
  direction: "left" | "right";
  label: string;
  atEnd: boolean;
  onPress: () => void;
}) {
  const Icon = ICONS[direction];
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={atEnd}
      onClick={atEnd ? undefined : onPress}
      className={cn(ROUND, atEnd ? "cursor-default opacity-40 shadow-none" : "hover:bg-accent")}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

export function ScrollArrow({
  direction,
  label,
  onPress,
}: {
  direction: keyof typeof ICONS;
  label: string;
  onPress: () => void;
}) {
  const Icon = ICONS[direction];
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-10 flex from-background from-35% to-transparent",
        PLACE[direction],
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={label}
        onClick={onPress}
        className={cn(ROUND, "pointer-events-auto hover:bg-accent")}
      >
        <Icon className="size-5" aria-hidden />
      </button>
    </div>
  );
}
