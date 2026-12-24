import type { Metadata } from "next";
import { headers } from "next/headers";

import { SubscriptionSettings } from "@/components/subscriptions/SubscriptionSettings";
import { getViewer } from "@/lib/access";
import { getFamilyScope } from "@/lib/active-family-queries";
import { isAppUserAgent } from "@/lib/app-shell";
import { effectivePersonAccess } from "@/lib/person-access";
import { PLANS_VERIFIED } from "@/lib/plans";
import { pricingVisible } from "@/lib/pricing-copy";
import { getFamilySubscription } from "@/lib/subscription-queries";
import { plansOf } from "@/lib/usage-queries";

export const metadata: Metadata = { title: "Subscription" };

export default async function SubscriptionPage() {
  const viewer = await getViewer();
  const [{ families, active }, plans, ua] = await Promise.all([
    getFamilyScope(viewer),
    // Their own families: a super admin can also look at others.
    plansOf(viewer.familyIds),
    headers().then((h) => h.get("user-agent") ?? ""),
  ]);
  const family = active ? await getFamilySubscription(viewer, active.id) : null;
  return (
    <SubscriptionSettings
      showPlans={!isAppUserAgent(ua) && pricingVisible(PLANS_VERIFIED, viewer)}
      access={effectivePersonAccess(plans)}
      family={family}
      severalFamilies={families.length > 1}
    />
  );
}
