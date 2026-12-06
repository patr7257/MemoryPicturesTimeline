import { inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { families as familiesTable } from "@/db/schema";
import type { StorageInfo } from "@/components/family/FamilyStorage";
import { FamilyAdmin } from "@/components/family/FamilyAdmin";
import { FamilyView } from "@/components/family/FamilyView";
import { getViewer } from "@/lib/access";
import { canAdminister } from "@/lib/access-policy";
import { invitePersonId } from "@/lib/family-admin";
import { getViewerFamilies, getVisiblePeople } from "@/lib/family-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { planOf } from "@/lib/plans";
import { toFamilyView } from "@/lib/admin-stats";
import { familyUsage } from "@/lib/usage-queries";

// Storage per family, only for the ids given (the families the viewer sees).
async function storageFor(ids: string[]): Promise<Record<string, StorageInfo>> {
  const out: Record<string, StorageInfo> = {};
  if (ids.length === 0) return out;
  const [usage, plans] = await Promise.all([
    familyUsage(ids),
    getDb().select({ id: familiesTable.id, plan: familiesTable.plan }).from(familiesTable).where(inArray(familiesTable.id, ids)),
  ]);
  for (const p of plans) {
    const u = usage.get(p.id) ?? { usedBytes: 0, photos: 0, unmeasured: 0 };
    const v = toFamilyView({
      id: p.id,
      name: "",
      planId: planOf(p.plan).id,
      people: 0,
      logins: 0,
      vacations: 0,
      photos: u.photos,
      usedBytes: u.usedBytes,
      unmeasured: u.unmeasured,
      lastUploadAt: null,
    });
    out[p.id] = { usedBytes: v.usedBytes, limitBytes: v.limitBytes, fraction: v.fraction, overLimit: v.overLimit };
  }
  return out;
}

// /family?invite=<personId>#people opens the invite form for that person.
export default async function FamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[] }>;
}) {
  const viewer = await getViewer();

  if (!canAdminister(viewer)) {
    // Read-only: only the viewer's own families and the people they may see.
    const [families, people] = await Promise.all([
      getViewerFamilies(viewer),
      getVisiblePeople(viewer),
    ]);
    const storage = await storageFor(families.map((f) => f.id));
    return <FamilyView families={families} people={people} hasPerson={viewer.personId !== null} storage={storage} />;
  }

  const { invite } = await searchParams;
  const data = await getFamilyAdminData();
  const storage = await storageFor(data.families.map((f) => f.id));
  return (
    <FamilyAdmin
      families={data.families}
      people={data.people}
      logins={data.logins}
      colors={resolvePersonColors(data.people)}
      viewerEmail={viewer.email}
      storage={storage}
      invitePersonId={invitePersonId(
        invite,
        data.people.map((p) => p.id),
      )}
    />
  );
}
