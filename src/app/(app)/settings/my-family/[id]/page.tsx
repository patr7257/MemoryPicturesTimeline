import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { renameFamily } from "@/actions/family";
import { renameOwnFamily } from "@/actions/own-family";
import { FamilyDashboard } from "@/components/family/FamilyDashboard";
import { FamilyManage } from "@/components/family/FamilyManage";
import { FamilyName } from "@/components/family/FamilyName";
import { FamilyPeople } from "@/components/family/FamilyPeople";
import { OwnFamilyAdmin } from "@/components/family/OwnFamilyAdmin";
import { ActivateFamily } from "@/components/settings/ActivateFamily";
import { getViewer } from "@/lib/access";
import { canManageFamily, type Viewer } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { isAppUserAgent } from "@/lib/app-shell";
import { asksForInvite, onlyFamily } from "@/lib/family-admin";
import { familyDashboard } from "@/lib/family-dashboard";
import { getFamilyFigures } from "@/lib/family-dashboard-queries";
import { findVisibleFamily, getVisiblePeople, type FamilyWithMembers } from "@/lib/family-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { getOwnFamilies } from "@/lib/own-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { PLANS_VERIFIED } from "@/lib/plans";
import { pricingVisible } from "@/lib/pricing-copy";
import { getFamilySubscription } from "@/lib/subscription-queries";

export const metadata: Metadata = { title: "My family" };

// Everything about one family. Which families a viewer may open: canSeeFamily in
// access-policy.ts.
export default async function OneFamilyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [viewer, { id }, { tab }] = await Promise.all([getViewer(), params, searchParams]);
  const family = await findVisibleFamily(viewer, id);
  if (!family) notFound();

  const [{ active }, plan, figures, parts, ua] = await Promise.all([
    getFamilyScope(viewer),
    getFamilySubscription(viewer, family.id),
    getFamilyFigures(viewer, family),
    familyParts(viewer, family, asksForInvite(tab)),
    headers().then((h) => h.get("user-agent") ?? ""),
  ]);
  return (
    <div key={family.id}>
      <ActivateFamily id={family.id} name={family.name} activeId={active?.id ?? null} />
      <FamilyName name={family.name} rename={parts.rename} />
      <div className="mt-4 space-y-8">
        {plan && (
          <FamilyDashboard
            familyId={family.id}
            view={familyDashboard({
              planId: plan.plan,
              storage: plan.storage,
              people: family.memberIds.length,
              figures,
              isAdmin: plan.isAdmin,
              admins: plan.admins,
              showPlans: !isAppUserAgent(ua) && pricingVisible(PLANS_VERIFIED, viewer),
            })}
          />
        )}
        {parts.body}
      </div>
    </div>
  );
}

type Parts = { rename: React.ComponentProps<typeof FamilyName>["rename"]; body: React.ReactNode };

// What this viewer may do: a super admin manages a family that does not run
// itself, its own admins one that does, and everyone else sees the people.
async function familyParts(viewer: Viewer, family: FamilyWithMembers, inviteOpen: boolean): Promise<Parts> {
  if (canManageFamily(viewer, family)) {
    const data = await getFamilyAdminData();
    const one = onlyFamily(data, family.id);
    if (!one) notFound();
    return {
      rename: renameFamily.bind(null, family.id),
      body: (
        <FamilyManage {...one} colors={resolvePersonColors(one.people)} viewerEmail={viewer.email} inviteOpen={inviteOpen} />
      ),
    };
  }

  const [people, own] = await Promise.all([getVisiblePeople(viewer), getOwnFamilies(viewer)]);
  const mine = own.find((f) => f.id === family.id);
  if (!mine) {
    return {
      rename: null,
      body: (
        <section aria-labelledby="family-members" className="flex flex-col gap-3">
          <h2 id="family-members" className="font-hand text-3xl leading-none">
            Family members
          </h2>
          <FamilyPeople memberIds={family.memberIds} people={people} />
        </section>
      ),
    };
  }
  return {
    rename: renameOwnFamily.bind(null, family.id),
    body: (
      <OwnFamilyAdmin
        familyId={family.id}
        familyName={family.name}
        people={mine.people}
        colors={resolvePersonColors(people.filter((p) => family.memberIds.includes(p.id)))}
        inviteOpen={inviteOpen}
      />
    ),
  };
}
