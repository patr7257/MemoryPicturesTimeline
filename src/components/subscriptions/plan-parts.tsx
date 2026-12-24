// Pieces shared by /subscriptions (PlanShelves) and Settings (PlanPicker).
import { Check } from "lucide-react";
import { useId } from "react";

import type { Billing } from "@/lib/pricing-copy";
import { cn } from "@/lib/utils";

export function BillingSwitch({
  value,
  onChange,
  text,
  mine,
  className,
}: {
  value: Billing;
  onChange: (billing: Billing) => void;
  text: { billingLegend: string; monthly: string; yearly: string };
  // The plan they have in each period, so it shows without switching.
  mine?: Record<Billing, string | null>;
  className?: string;
}) {
  // Two switches on one page must not be one radio group.
  const name = useId();
  return (
    <fieldset className={cn("inline-flex rounded-pill bg-secondary p-1", className)}>
      <legend className="sr-only">{text.billingLegend}</legend>
      {(["monthly", "yearly"] as const).map((b) => (
        <label key={b} className="relative cursor-pointer">
          <input type="radio" name={name} value={b} checked={value === b} onChange={() => onChange(b)} className="peer sr-only" />
          <span className="flex h-11 items-center gap-2 rounded-pill px-4 font-semibold sm:px-6 transition-colors duration-100 peer-checked:bg-card peer-checked:shadow-[0_2px_8px_var(--paper-shadow)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground">
            {b === "monthly" ? text.monthly : text.yearly}
            {mine?.[b] && (
              <span className="flex items-center gap-1 bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
                <Check aria-hidden className="size-3" strokeWidth={3} />
                <span className="sr-only">Active: </span>
                {mine[b]}
              </span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

// What a family plan holds: three lines in the same order on every card.
export function PlanCounts({ counts, className }: { counts: readonly string[]; className?: string }) {
  return (
    <ul className={cn("list-none space-y-0.5 p-0 font-bold tabular-nums", className)}>
      {counts.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

const PLAN_ROW = "mt-3 flex h-12 w-full items-center justify-center px-4 font-bold";
// Neither to be bought nor the plan they have.
const QUIET = "border-2 border-foreground/40";

// Where the button of a paid plan is, on a plan that costs nothing.
export function FreeState({ children }: { children: React.ReactNode }) {
  return <p className={cn(PLAN_ROW, QUIET)}>{children}</p>;
}

// The button of a paid plan. Without a checkout address there is nothing to
// start, so it is never a live button (checkoutFor in plan-cards.ts).
export function PaidButton({
  plan,
  recommended,
  checkout,
  text,
}: {
  plan: string;
  recommended: boolean;
  checkout: string | null;
  text: { paidAction: string; checkoutAction: string };
}) {
  const className = cn(PLAN_ROW, "rounded-lg", recommended ? "bg-foreground text-background" : QUIET);
  if (checkout !== null) {
    return (
      <a href={checkout} aria-label={`${text.checkoutAction} ${plan}`} className={className}>
        {text.checkoutAction}
      </a>
    );
  }
  return (
    <button type="button" disabled aria-label={`${plan}: ${text.paidAction}`} className={cn(className, "cursor-not-allowed")}>
      {text.paidAction}
    </button>
  );
}
