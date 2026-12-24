import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { getViewer } from "@/lib/access";
import { getAdminOverview } from "@/lib/admin-queries";
import { invitePersonId } from "@/lib/family-admin";
import { familyStorageViews } from "@/lib/family-storage";
import { getFamilyAdminData } from "@/lib/member-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { PLANS_VERIFIED, PRICING_ISSUE_URL } from "@/lib/plans";

export const metadata: Metadata = { title: "Admin" };

// /admin?invite=<personId>#people opens the invite form for that person.
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[]; family?: string | string[] }>;
}) {
  const viewer = await getViewer();
  const data = await getAdminOverview(viewer);
  if (!data) notFound();
  const [{ invite, family }, managed] = await Promise.all([searchParams, getFamilyAdminData()]);
  // The overview has already read every family's usage.
  const storage = await familyStorageViews(
    managed.families.map((f) => f.id),
    async () => data.families.map((f) => ({ ...f, plan: f.planId })),
  );
  const invited = invitePersonId(
    invite,
    managed.people.map((p) => p.id),
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-hand text-4xl leading-none sm:text-5xl">Admin</h1>
        {!PLANS_VERIFIED && (
          <a href={PRICING_ISSUE_URL} className="text-sm text-muted-foreground underline underline-offset-2">
            Placeholder prices, not checked yet (issue 18)
          </a>
        )}
      </div>

      <AdminTabs
        families={managed.families}
        people={managed.people}
        logins={managed.logins}
        colors={resolvePersonColors(managed.people)}
        viewerEmail={viewer.email}
        storage={storage}
        invitePersonId={invited}
        aboutPeople={invited !== null || family !== undefined}
        overview={<AdminOverview data={data} now={new Date()} />}
      />
    </main>
  );
}
