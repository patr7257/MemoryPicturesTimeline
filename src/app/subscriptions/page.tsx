import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SubscriptionsView } from "@/components/subscriptions/SubscriptionsView";
import { getViewerOrNull } from "@/lib/access";
import { PLANS_VERIFIED } from "@/lib/plans";
import { PAGE_TEXT, pricingVisible } from "@/lib/pricing-copy";

// Placeholder prices must never be prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: PAGE_TEXT.title,
  robots: PLANS_VERIFIED ? { index: true, follow: true } : { index: false, follow: false },
};

export default async function SubscriptionsPage() {
  // getViewerOrNull answers null without a session (it does not redirect).
  const viewer = await getViewerOrNull();
  if (!pricingVisible(PLANS_VERIFIED, viewer)) notFound();
  return <SubscriptionsView signedIn={viewer !== null} showPlaceholderNotice={!PLANS_VERIFIED} />;
}
