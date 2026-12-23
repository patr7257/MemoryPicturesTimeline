import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import { SIDE_SAFE } from "@/components/public/side-safe";
import { cn } from "@/lib/utils";

import { PERSON_PLANS, PLANS_FOR_SALE, PRICING_ISSUE_URL, type PlanId } from "@/lib/plans";
import {
  FAMILY_PLAN_LINES,
  PAGE_TEXT,
  PERSON_PLAN_COPY,
  PRICING_FAQ,
  familySizeLine,
  priceView,
  roomLabel,
  roomNote,
} from "@/lib/pricing-copy";

import type { SceneId } from "./PlanArt";
import { PlanShelves, type FamilyCard, type PersonCard } from "./PlanShelves";

const LOOK: Record<Exclude<PlanId, "founder">, { scene: SceneId; layers: number }> = {
  free: { scene: "beach", layers: 0 },
  plus: { scene: "mountains", layers: 2 },
  max: { scene: "islands", layers: 4 },
};

const prices = (p: { monthlyDkk: number | null; yearlyDkk: number | null }) => ({
  monthly: priceView(p, "monthly"),
  yearly: priceView(p, "yearly"),
});

// The whole page. The route decides who may see it (src/app/subscriptions/page.tsx).
export function SubscriptionsView({ signedIn, showPlaceholderNotice }: { signedIn: boolean; showPlaceholderNotice: boolean }) {
  const family: FamilyCard[] = PLANS_FOR_SALE.flatMap((p) =>
    p.id === "founder"
      ? []
      : [
          {
            id: p.id,
            name: p.name,
            line: FAMILY_PLAN_LINES[p.id],
            recommended: p.recommended,
            price: prices(p),
            free: p.monthlyDkk === 0,
            room: roomLabel(p),
            roomNote: roomNote(p),
            ...LOOK[p.id],
          },
        ],
  );
  const person: PersonCard[] = PERSON_PLANS.map((p) => ({
    id: p.id,
    name: p.name,
    recommended: p.recommended,
    price: prices(p),
    free: p.monthlyDkk === 0,
    ...PERSON_PLAN_COPY[p.id],
  }));

  return (
    <main className={cn("mx-auto w-full max-w-6xl py-10 selection:bg-accent sm:py-14", SIDE_SAFE)}>
      {showPlaceholderNotice ? (
        <p role="note" className="mb-8 rounded-lg bg-accent px-4 py-3 text-sm text-accent-foreground">
          {PAGE_TEXT.placeholderNotice}{" "}
          <a href={PRICING_ISSUE_URL} className="font-semibold underline underline-offset-4">
            {PAGE_TEXT.placeholderLink}
          </a>
        </p>
      ) : null}

      <header className="max-w-2xl">
        <h1 className="font-hand text-6xl leading-none text-balance sm:text-7xl">{PAGE_TEXT.title}</h1>
        <p className="mt-4 text-xl text-pretty">{PAGE_TEXT.intro}</p>
      </header>

      <PlanShelves
        family={family}
        person={person}
        freeHref={signedIn ? "/timeline" : "/signup"}
        text={{
          billingLegend: PAGE_TEXT.billingLegend,
          monthly: PAGE_TEXT.monthly,
          yearly: PAGE_TEXT.yearly,
          recommended: PAGE_TEXT.recommended,
          familyHeading: PAGE_TEXT.familyHeading,
          familyIntro: `${PAGE_TEXT.familyIntro} ${familySizeLine()}.`,
          personHeading: PAGE_TEXT.personHeading,
          personIntro: PAGE_TEXT.personIntro,
          freeAction: signedIn ? PAGE_TEXT.freeActionSignedIn : PAGE_TEXT.freeAction,
          paidAction: PAGE_TEXT.notOpenYet,
        }}
      />

      <aside aria-labelledby="backup" className="mt-24 flex max-w-3xl gap-4 bg-card p-6 shadow-[0_2px_10px_var(--paper-shadow)] sm:p-8">
        <TriangleAlert aria-hidden className="mt-1 size-7 shrink-0 text-primary" />
        <div>
          <h2 id="backup" className="font-hand text-3xl leading-tight">{PAGE_TEXT.backupHeading}</h2>
          <p className="mt-2 text-pretty">{PAGE_TEXT.backupText}</p>
        </div>
      </aside>

      <section aria-labelledby="faq" className="mt-20 max-w-3xl">
        <h2 id="faq" className="font-hand text-4xl">{PAGE_TEXT.faqHeading}</h2>
        <dl className="mt-6 space-y-6">
          {PRICING_FAQ.map((item) => (
            <div key={item.q}>
              <dt className="text-lg font-bold">{item.q}</dt>
              <dd className="mt-1 max-w-[70ch] text-pretty">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="mt-16 border-t border-border pt-6">
        <Link href={signedIn ? "/timeline" : "/login"} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          {signedIn ? PAGE_TEXT.backToApp : PAGE_TEXT.signIn}
        </Link>
      </footer>
    </main>
  );
}
