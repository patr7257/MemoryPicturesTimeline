import type { Metadata } from "next";
import { FamilyAdmin } from "@/components/family/FamilyAdmin";
import { FamilyView } from "@/components/family/FamilyView";
import { getViewer } from "@/lib/access";
import { canAdminister } from "@/lib/access-policy";
import { invitePersonId } from "@/lib/family-admin";
import { getViewerFamilies, getVisiblePeople } from "@/lib/family-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { getOwnFamilies, vacationCountLines } from "@/lib/own-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { familyStorageViews } from "@/lib/family-storage";
import { loadFamilyStorage } from "@/lib/family-storage-queries";

export const metadata: Metadata = { title: "Family" };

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
    const [storage, counts] = await Promise.all([familyStorageViews(ids, loadFamilyStorage), vacationCountLines(ids)]);
    return (
      <FamilyView families={families} people={people} hasPerson={viewer.personId !== null} storage={storage} own={own} counts={counts} />
    );
  }

  const { invite } = await searchParams;
  const data = await getFamilyAdminData();
  const storage = await familyStorageViews(data.families.map((f) => f.id), loadFamilyStorage);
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
