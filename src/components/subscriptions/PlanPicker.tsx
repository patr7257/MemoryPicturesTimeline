"use client";

// Three plans as equal cards, in Settings. The prices arrive as props, as in
// PlanShelves.
import { Check } from "lucide-react";
import { useState } from "react";

import type { Billing } from "@/lib/pricing-copy";
import { cn } from "@/lib/utils";

import { Scene, Stamp } from "./PlanArt";
import { BillingSwitch, FreeState, PaidButton } from "./plan-parts";
import { Tape, type FamilyCard, type PersonCard } from "./PlanShelves";

export type PickerText = {
  billingLegend: string;
  monthly: string;
  yearly: string;
  recommended: string;
  paidAction: string;
  checkoutAction: string;
  // On a card that costs nothing and is not theirs.
  free: string;
  // On the card of the plan they have now: at its top, and in place of a button.
  active: string;
  current: string;
};

export function PlanPicker({
  label,
  cards,
  startBilling,
  text,
}: {
  label: string;
  // active: the plan they have, in the period they have it in (markCards).
  cards: ((FamilyCard | PersonCard) & { active: Record<Billing, boolean> })[];
  // The period shown first.
  startBilling: Billing;
  text: PickerText;
}) {
  const [billing, setBilling] = useState<Billing>(startBilling);
  const mine = (b: Billing) => cards.find((c) => c.active[b])?.name ?? null;
  return (
    <div className="@container mt-6">
      <BillingSwitch value={billing} onChange={setBilling} text={text} mine={{ monthly: mine("monthly"), yearly: mine("yearly") }} />
      {/* Beside each other only where three fit, and then equally tall. */}
      <ul aria-label={label} className="mt-9 grid list-none grid-cols-1 gap-8 p-0 @xl:grid-cols-3 @xl:gap-3">
        {cards.map((plan) => {
          const price = plan.price[billing];
          const active = plan.active[billing];
          return (
            <li key={plan.id} className="relative">
              <article
                aria-labelledby={`pick-${plan.id}`}
                className={cn(
                  "flex h-full flex-col bg-card px-4 pt-6 pb-4 shadow-[0_2px_10px_var(--paper-shadow)]",
                  active ? "ring-2 ring-primary" : plan.recommended && "ring-2 ring-accent",
                )}
              >
                {active ? (
                  <p className="absolute -top-3.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 bg-primary px-3 py-1 text-sm font-bold text-primary-foreground">
                    <Check aria-hidden className="size-4" strokeWidth={3} />
                    {text.active}
                  </p>
                ) : (
                  plan.recommended && <Tape>{text.recommended}</Tape>
                )}
                {"stamps" in plan ? (
                  <div className="flex h-16 items-center justify-center">
                    {plan.stamps.map((s) => (
                      <Stamp key={s} id={s} className="-mx-0.5 size-16" />
                    ))}
                  </div>
                ) : (
                  <div className="h-20 shrink-0 overflow-hidden">
                    <Scene id={plan.scene} />
                  </div>
                )}
                <h4 id={`pick-${plan.id}`} className="mt-4 font-hand text-3xl leading-none">
                  {plan.name}
                </h4>
                {"stamps" in plan ? (
                  <>
                    <p className="mt-2 text-sm text-pretty">{plan.line}</p>
                    {plan.includes && <p className="mt-3 text-sm font-semibold">{plan.includes}</p>}
                    <ul className={cn("list-none space-y-1.5 p-0 text-sm", plan.includes ? "mt-1.5" : "mt-3")}>
                      {plan.features.map((f) => (
                        <li key={f} className="flex gap-2">
                          <Check aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={3} />
                          <span className="min-w-0">{f}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-xl font-bold tabular-nums">{plan.room}</p>
                    <p className="text-sm text-pretty">{plan.roomNote}</p>
                    <p className="mt-2 text-sm text-pretty text-muted-foreground">{plan.line}</p>
                  </>
                )}
                <div className="mt-auto pt-5">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-3xl font-extrabold tabular-nums">{price.amount}</span>
                    {price.per && <span>{price.per}</span>}
                  </p>
                  {/* Keeps its height in both periods, so the cards do not jump. */}
                  <p className="min-h-5 text-sm @xl:min-h-10">{price.note}</p>
                  {active ? (
                    <p className="mt-3 flex h-12 items-center justify-center gap-2 bg-secondary px-2 font-bold">
                      <Check aria-hidden className="size-5 shrink-0" strokeWidth={3} />
                      {text.current}
                    </p>
                  ) : plan.free ? (
                    <FreeState>{text.free}</FreeState>
                  ) : (
                    <PaidButton plan={plan.name} recommended={plan.recommended} checkout={plan.checkout?.[billing] ?? null} text={text} />
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
