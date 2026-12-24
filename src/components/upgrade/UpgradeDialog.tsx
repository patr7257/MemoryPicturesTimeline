"use client";

// The one upgrade popup, for a locked feature and for a family's full plan. It says
// only what the server gave it (src/lib/upgrade.ts): in the iPhone app that holds no
// price and no way to buy, and WebOnly is the second lock.
import { useEffect, useEffectEvent, useId, useState } from "react";
import { Check } from "lucide-react";
import Link from "next/link";

import { PaidButton } from "@/components/subscriptions/plan-parts";
import { WebOnly } from "@/components/subscriptions/WebOnly";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/vacations/ResponsiveDialog";
import type { Billing } from "@/lib/pricing-copy";
import type { UpgradeOffer } from "@/lib/upgrade";
import { cn } from "@/lib/utils";

export function UpgradeDialog({ offer, onClose }: { offer: UpgradeOffer; onClose: () => void }) {
  // Escape closes the popup and not also a form it opened over.
  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    onClose();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onEscape(e);
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, []);

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()} title={offer.title} description={offer.text}>
      <UpgradeBody offer={offer} onClose={onClose} />
    </ResponsiveDialog>
  );
}

// Apart from the dialog, which does not render on the server, so a test can read it.
export function UpgradeBody({ offer, onClose }: { offer: UpgradeOffer; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-4 pt-2 text-base">
      {offer.plan && offer.list.length > 0 && (
        <div>
          <p className="font-semibold">{offer.plan} holds</p>
          <ul className="mt-1.5 list-none space-y-1.5 p-0">
            {offer.list.map((line) => (
              <li key={line} className="flex gap-2">
                <Check aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={3} />
                <span className="min-w-0">{line}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {offer.note && <p className="text-pretty text-muted-foreground">{offer.note}</p>}
      {offer.sale && offer.plan && (
        <WebOnly>
          <Sale plan={offer.plan} sale={offer.sale} onClose={onClose} />
        </WebOnly>
      )}
      <Button type="button" variant="ghost" className="h-11 w-full text-sm" onClick={onClose}>
        {offer.sale ? "Not now" : "Close"}
      </Button>
    </div>
  );
}

function Sale({ plan, sale, onClose }: { plan: string; sale: NonNullable<UpgradeOffer["sale"]>; onClose: () => void }) {
  const [billing, setBilling] = useState<Billing>("monthly");
  const name = useId();
  return (
    <div>
      <fieldset>
        <legend className="sr-only">How often you pay</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["monthly", "yearly"] as const).map((b) => (
            <label
              key={b}
              className={cn(
                "flex cursor-pointer flex-col border-2 px-3 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground",
                billing === b ? "border-foreground" : "border-border",
              )}
            >
              <input type="radio" name={name} value={b} checked={billing === b} onChange={() => setBilling(b)} className="sr-only" />
              <span className="text-2xl font-extrabold tabular-nums">{sale.price[b].amount}</span>
              <span>{sale.price[b].per}</span>
              <span className="text-sm text-pretty text-muted-foreground">{sale.price[b].note}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <PaidButton plan={plan} recommended checkout={sale.checkout?.[billing] ?? null} text={sale} />
      {sale.checkout === null && <p className="mt-2 text-sm text-pretty text-muted-foreground">Plans cannot be bought yet, so there is nothing to pay.</p>}
      <Link
        href={sale.href}
        onClick={onClose}
        className="mt-1 flex min-h-11 items-center justify-center font-semibold underline underline-offset-4"
      >
        See all plans
      </Link>
    </div>
  );
}
