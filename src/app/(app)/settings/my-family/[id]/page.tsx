import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { renameFamily } from "@/actions/family";
import { renameOwnFamily } from "@/actions/own-family";
import { FamilyManage } from "@/components/family/FamilyManage";
import { FamilyName } from "@/components/family/FamilyName";
import { FamilyPeople } from "@/components/family/FamilyPeople";
import { FamilyStorage } from "@/components/family/FamilyStorage";
import { OwnFamilyAdmin } from "@/components/family/OwnFamilyAdmin";
import { ActivateFamily } from "@/components/settings/ActivateFamily";
import { ChangeFamily } from "@/components/settings/ChangeFamily";
import { SettingsPage } from "@/components/settings/parts";
import { getViewer } from "@/lib/access";
import { canManageFamily, type Viewer } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { onlyFamily } from "@/lib/family-admin";
import { findVisibleFamily, getVisiblePeople, type FamilyWithMembers } from "@/lib/family-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { getOwnFamilies } from "@/lib/own-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { planOf } from "@/lib/plans";
import { getFamilySubscription } from "@/lib/subscription-queries";
import { subscriptionAddress } from "@/lib/subscription-tabs";

export const metadata: Metadata = { title: "My family" };

// One family. Which families a viewer may open: canSeeFamily in access-policy.ts.
export default async function OneFamilyPage({ params }: { params: Promise<{ id: string }> }) {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  const family = await findVisibleFamily(viewer, id);
  if (!family) notFound();

  const [{ families, active }, plan, parts] = await Promise.all([
    getFamilyScope(viewer),
    getFamilySubscription(viewer, family.id),
    familyParts(viewer, family),
  ]);
  const several = families.length > 1;
  return (
    <SettingsPage
      key={family.id}
      title="My family"
      intro={several ? "The whole site shows the family you pick here, and new vacations are stored with it." : undefined}
    >
      <ActivateFamily id={family.id} name={family.name} activeId={active?.id ?? null} />
      <div className="flex flex-col gap-2">
        <FamilyName familyId={family.id} name={family.name} rename={parts.rename}>
          {several ? (
            <ChangeFamily
              families={families.map((f) => ({ id: f.id, name: f.name }))}
              familyId={family.id}
              name="Family"
              label={family.name}
              className="max-w-sm flex-1 text-base font-semibold md:pointer-fine:h-10 md:pointer-fine:text-base"
            />
          ) : undefined}
        </FamilyName>
        {plan && (
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <p>{planOf(plan.plan).name}</p>
              {plan.isAdmin && (
                <Link
                  href={subscriptionAddress("family") as Route}
                  className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4 pointer-fine:min-h-0"
                >
                  Family subscription
                </Link>
              )}
            </div>
            <FamilyStorage info={plan.storage} counts={plan.counts} />
          </div>
        )}
      </div>
      {parts.body}
    </SettingsPage>
  );
}

type Parts = { rename: React.ComponentProps<typeof FamilyName>["rename"]; body: React.ReactNode };

// What this viewer may do: a super admin manages a family that does not run
// itself, its own admins one that does, and everyone else sees the people.
async function familyParts(viewer: Viewer, family: FamilyWithMembers): Promise<Parts> {
  if (canManageFamily(viewer, family)) {
    const data = await getFamilyAdminData();
    const one = onlyFamily(data, family.id);
    if (!one) notFound();
    return {
      rename: renameFamily.bind(null, family.id),
      body: <FamilyManage {...one} colors={resolvePersonColors(data.people)} viewerEmail={viewer.email} />,
    };
  }

  const [people, own] = await Promise.all([getVisiblePeople(viewer), getOwnFamilies(viewer)]);
  const mine = own.find((f) => f.id === family.id);
  if (!mine) return { rename: null, body: <FamilyPeople memberIds={family.memberIds} people={people} /> };
  return {
    rename: renameOwnFamily.bind(null, family.id),
    body: (
      <OwnFamilyAdmin familyId={family.id} familyName={family.name} people={mine.people} colors={resolvePersonColors(people)} />
    ),
  };
}
