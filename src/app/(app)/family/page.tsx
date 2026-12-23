import { inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { families as familiesTable } from "@/db/schema";
import { FamilyAdmin } from "@/components/family/FamilyAdmin";
import { FamilyView } from "@/components/family/FamilyView";
import { getViewer } from "@/lib/access";
import { canAdminister } from "@/lib/access-policy";
import { invitePersonId } from "@/lib/family-admin";
import { getViewerFamilies, getVisiblePeople } from "@/lib/family-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { getOwnFamilies, vacationCountLines } from "@/lib/own-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { familyStorageViews, type FamilyStorageFacts } from "@/lib/family-storage";
import { familyUsage } from "@/lib/usage-queries";

// The reader for familyStorageViews: usage and plan of exactly these ids.
async function loadStorage(ids: string[]): Promise<FamilyStorageFacts[]> {
  const [usage, plans] = await Promise.all([
    familyUsage(ids),
    getDb().select({ id: familiesTable.id, plan: familiesTable.plan }).from(familiesTable).where(inArray(familiesTable.id, ids)),
  ]);
  return plans.map((p) => ({ id: p.id, plan: p.plan, ...(usage.get(p.id) ?? { usedBytes: 0, photos: 0, unmeasured: 0 }) }));
}

// /family?invite=<personId>#people opens the invite form for that person.
export default async function FamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[] }>;
}) {
  const viewer = await getViewer();

  if (!canAdminister(viewer)) {
    // Only the viewer's own families and the people they may see.
    const [families, people, own] = await Promise.all([
      getViewerFamilies(viewer),
      getVisiblePeople(viewer),
      getOwnFamilies(viewer),
    ]);
    const ids = families.map((f) => f.id);
    const [storage, counts] = await Promise.all([familyStorageViews(ids, loadStorage), vacationCountLines(ids)]);
    return (
      <FamilyView families={families} people={people} hasPerson={viewer.personId !== null} storage={storage} own={own} counts={counts} />
    );
  }

  const { invite } = await searchParams;
  const data = await getFamilyAdminData();
  const storage = await familyStorageViews(data.families.map((f) => f.id), loadStorage);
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
