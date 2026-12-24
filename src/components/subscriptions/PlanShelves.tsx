"use client";

// The two rows of plans on /subscriptions and the monthly or yearly switch
// that both follow. The prices arrive as props: this file must not import
// src/lib/plans.ts, which would put hidden prices in the browser bundle.
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { Billing, PriceView, StampId } from "@/lib/pricing-copy";
import { cn } from "@/lib/utils";

import { Scene, Stamp, type SceneId } from "./PlanArt";

type Card = {
  id: string;
  name: string;
  line: string;
  recommended: boolean;
  price: Record<Billing, PriceView>;
  free: boolean;
};
export type FamilyCard = Card & { scene: SceneId; layers: number; room: string; roomNote: string };
export type PersonCard = Card & { stamps: StampId[]; includes: string | null; features: string[] };

export type ShelfText = {
  billingLegend: string;
  monthly: string;
  yearly: string;
  recommended: string;
  familyHeading: string;
  familyIntro: string;
  personHeading: string;
  personIntro: string;
  freeAction: string;
  paidAction: string;
};

// The sheets behind a family card: the bigger the plan, the thicker the pile.
const SHEETS = ["rotate-2", "-rotate-2", "rotate-[3.5deg]", "-rotate-[3.5deg]"];

export function PlanShelves({
  family,
  person,
  text,
  freeHref,
}: {
  family: FamilyCard[];
  person: PersonCard[];
  text: ShelfText;
  freeHref: "/signup" | "/timeline";
}) {
  const [billing, setBilling] = useState<Billing>("monthly");

  return (
    <>
      <fieldset className="mt-8 inline-flex rounded-full bg-secondary p-1">
        <legend className="sr-only">{text.billingLegend}</legend>
        {(["monthly", "yearly"] as const).map((b) => (
          <label key={b} className="cursor-pointer">
            <input type="radio" name="billing" value={b} checked={billing === b} onChange={() => setBilling(b)} className="peer sr-only" />
            <span className="flex h-11 items-center rounded-full px-6 font-semibold transition-colors duration-100 peer-checked:bg-card peer-checked:shadow-[0_2px_8px_var(--paper-shadow)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground">
              {b === "monthly" ? text.monthly : text.yearly}
            </span>
          </label>
        ))}
      </fieldset>

      <section aria-labelledby="family-plans" className="mt-14">
        <h2 id="family-plans" className="font-hand text-4xl sm:text-5xl">{text.familyHeading}</h2>
        <p className="mt-1 text-lg text-muted-foreground">{text.familyIntro}</p>
        <ul className="mt-12 grid grid-cols-1 list-none gap-x-8 gap-y-14 p-0 lg:grid-cols-[1fr_1.18fr_1fr]">
          {family.map((plan) => (
            <li key={plan.id} className="group relative mx-auto w-full max-w-md">
              {SHEETS.slice(0, plan.layers).map((tilt) => (
                <span
                  key={tilt}
                  aria-hidden
                  className={cn("absolute inset-0 bg-card shadow-[0_2px_10px_var(--paper-shadow)]", tilt)}
                />
              ))}
              <article aria-labelledby={`plan-${plan.id}`} className="relative flex h-full flex-col bg-card p-3 pb-6 shadow-[0_6px_24px_var(--paper-shadow)]">
                {plan.recommended && <Tape>{text.recommended}</Tape>}
                <div className="h-40 shrink-0 overflow-hidden">
                  <Scene id={plan.scene} />
                </div>
                <div className="flex flex-1 flex-col px-3 pt-4">
                  <h3 id={`plan-${plan.id}`} className="font-hand text-4xl leading-none">{plan.name}</h3>
                  <p className="mt-4 text-2xl font-bold tabular-nums">{plan.room}</p>
                  <p>{plan.roomNote}</p>
                  <p className="mt-3 text-muted-foreground text-pretty">{plan.line}</p>
                  <Price view={plan.price[billing]} />
                  <Action plan={plan} text={text} freeHref={freeHref} />
                </div>
              </article>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="person-plans" className="mt-24">
        <h2 id="person-plans" className="font-hand text-4xl sm:text-5xl">{text.personHeading}</h2>
        <p className="mt-1 text-lg text-muted-foreground">{text.personIntro}</p>
        <ul className="mt-12 grid grid-cols-1 list-none gap-8 p-0 lg:grid-cols-[1fr_1.18fr_1fr]">
          {person.map((plan) => (
            <li key={plan.id} className="relative mx-auto w-full max-w-md">
              <article
                aria-labelledby={`plan-${plan.id}`}
                className={cn(
                  "relative flex h-full flex-col rounded-xl px-6 pt-10 pb-7",
                  plan.recommended ? "bg-accent text-accent-foreground shadow-[0_6px_24px_var(--paper-shadow)]" : "bg-secondary",
                )}
              >
                {plan.recommended && <Tape light>{text.recommended}</Tape>}
                <div className="flex justify-center">
                  {plan.stamps.map((s) => (
                    <Stamp key={s} id={s} className="-mx-1 size-20 sm:size-24" />
                  ))}
                </div>
                <h3 id={`plan-${plan.id}`} className="mt-5 font-hand text-4xl leading-none">{plan.name}</h3>
                <p className="mt-2 text-pretty">{plan.line}</p>
                {plan.includes && <p className="mt-5 font-semibold">{plan.includes}</p>}
                <ul className={cn("list-none space-y-2 p-0", plan.includes ? "mt-2" : "mt-5")}>
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <Check aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={3} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Price view={plan.price[billing]} />
                <Action plan={plan} text={text} freeHref={freeHref} />
              </article>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Tape({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p
      className={cn(
        "absolute -top-4 left-1/2 z-10 -translate-x-1/2 -rotate-2 px-6 py-1 font-hand text-2xl leading-tight shadow-sm",
        light ? "bg-card text-foreground" : "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </p>
  );
}

// The note line keeps its height in both periods, so the cards do not jump. The
// cards of a row are equally tall, and the prices stand level at the bottom.
function Price({ view }: { view: PriceView }) {
  return (
    <div className="mt-auto pt-6">
      <p className="flex items-baseline gap-2">
        <span className="text-4xl font-extrabold tabular-nums">{view.amount}</span>
        {view.per && <span>{view.per}</span>}
      </p>
      <p className="min-h-6 text-sm">{view.note}</p>
    </div>
  );
}

function Action({ plan, text, freeHref }: { plan: Card; text: ShelfText; freeHref: "/signup" | "/timeline" }) {
  const base = "mt-3 flex h-12 w-full items-center justify-center rounded-lg px-4 font-bold";
  if (plan.free) {
    return (
      <Link
        href={freeHref}
        className={cn(
          base,
          "border-2 border-foreground transition-colors duration-100 hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        )}
      >
        {text.freeAction}
      </Link>
    );
  }
  // Payment does not exist yet, so there is nothing to start: never a live button.
  return (
    <button
      type="button"
      disabled
      aria-label={`${plan.name}: ${text.paidAction}`}
      className={cn(base, "cursor-not-allowed", plan.recommended ? "bg-foreground text-background" : "border-2 border-foreground/40")}
    >
      {text.paidAction}
    </button>
  );
}
