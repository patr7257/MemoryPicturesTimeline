"use client";

// The mark of a locked feature: a small lock and the name of the plan that holds
// it. Goes inside the control's own label, so a screen reader hears it there.
// Draws nothing when the feature is open.
import { Lock } from "lucide-react";

import type { FeatureId } from "@/lib/features";
import { cn } from "@/lib/utils";

import { useLocked } from "./UpgradeProvider";

export function PlanLock({
  feature,
  iconOnly = false,
  className,
}: {
  feature: FeatureId;
  // Where the name does not fit: only screen readers get it then.
  iconOnly?: boolean;
  className?: string;
}) {
  const offer = useLocked(feature);
  if (!offer) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-semibold", className)}>
      <Lock aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">, locked, part of </span>
      <span className={iconOnly ? "sr-only" : undefined}>{offer.plan}</span>
    </span>
  );
}
