import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getViewerOrNull } from "@/lib/access";
import { isSuperAdmin } from "@/lib/access-policy";
import { PLANS_FOR_SALE, PLANS_VERIFIED, PRICING_ISSUE_URL } from "@/lib/plans";
import {
  INCLUDED_FEATURES,
  PAGE_TEXT,
  PAYER_LINE,
  PRICING_FAQ,
  PRICING_INTRO,
  familySizeLine,
  monthlyLabel,
  pricingVisible,
  storageLabel,
  yearlyLabel,
} from "@/lib/pricing-copy";

// Placeholder prices must never be prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: PAGE_TEXT.title,
  robots: PLANS_VERIFIED ? { index: true, follow: true } : { index: false, follow: false },
};

export default async function PricingPage() {
  // getViewerOrNull answers null without a session (it does not redirect).
  const viewer = await getViewerOrNull();
  if (!pricingVisible(PLANS_VERIFIED, viewer)) notFound();

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:py-14">
      {!PLANS_VERIFIED && viewer && isSuperAdmin(viewer) ? (
        <p
          role="note"
          className="mb-8 rounded-lg border border-border bg-accent px-4 py-3 text-sm text-accent-foreground"
        >
          {PAGE_TEXT.placeholderNotice}{" "}
          <a href={PRICING_ISSUE_URL} className="font-semibold underline underline-offset-4">
            {PAGE_TEXT.placeholderLink}
          </a>
        </p>
      ) : null}

      <header className="max-w-2xl">
        <h1 className="font-hand text-5xl leading-tight text-balance sm:text-6xl">{PAGE_TEXT.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground text-pretty">
          {PRICING_INTRO}
        </p>
      </header>

      <ul className="mt-10 grid list-none gap-5 p-0 md:grid-cols-3">
        {PLANS_FOR_SALE.map((plan) => {
          const monthly = monthlyLabel(plan);
          const yearly = yearlyLabel(plan);
          return (
            <li key={plan.id}>
              <section
                aria-labelledby={`plan-${plan.id}`}
                className="flex h-full flex-col rounded-xl border border-border bg-card p-6 text-card-foreground shadow-md"
              >
                <h2 id={`plan-${plan.id}`} className="font-hand text-3xl">
                  {plan.name}
                </h2>
                <p className="mt-4 text-4xl font-bold tabular-nums">{storageLabel(plan)}</p>
                <p className="text-sm text-muted-foreground">{PAGE_TEXT.planStorageNote}</p>
                <p className="mt-6 text-lg font-semibold tabular-nums">{monthly}</p>
                {yearly ? <p className="text-sm text-muted-foreground tabular-nums">{yearly}</p> : null}
              </section>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="included" className="mt-14 max-w-2xl">
        <h2 id="included" className="font-hand text-3xl">
          {PAGE_TEXT.includedHeading}
        </h2>
        <ul className="mt-4 space-y-2 pl-5 [list-style:disc] marker:text-primary">
          <li>{familySizeLine()}</li>
          <li>{PAYER_LINE}</li>
          {INCLUDED_FEATURES.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq" className="mt-14 max-w-2xl">
        <h2 id="faq" className="font-hand text-3xl">
          {PAGE_TEXT.faqHeading}
        </h2>
        <dl className="mt-4 space-y-5">
          {PRICING_FAQ.map((item) => (
            <div key={item.q}>
              <dt className="font-semibold">{item.q}</dt>
              <dd className="mt-1 text-muted-foreground text-pretty">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="mt-14 max-w-2xl border-t border-border pt-6 text-sm text-muted-foreground">
        <p>
          {PAGE_TEXT.appLine}{" "}
          {viewer ? (
            <Link href="/timeline" className="underline underline-offset-4">
              {PAGE_TEXT.backToApp}
            </Link>
          ) : (
            <Link href="/login" className="underline underline-offset-4">
              {PAGE_TEXT.signIn}
            </Link>
          )}
        </p>
      </footer>
    </main>
  );
}
