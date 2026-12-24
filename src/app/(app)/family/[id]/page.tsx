import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FamilyManage } from "@/components/family/FamilyManage";
import { FamilyView } from "@/components/family/FamilyView";
import { getViewer } from "@/lib/access";
import { canManageFamily } from "@/lib/access-policy";
import { onlyFamily } from "@/lib/family-admin";
import { findVisibleFamily, getVisiblePeople } from "@/lib/family-queries";
import { familyStorageViews } from "@/lib/family-storage";
import { loadFamilyStorage } from "@/lib/family-storage-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { getOwnFamilies, vacationCountLines } from "@/lib/own-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";

export const metadata: Metadata = { title: "My family" };

// One family. Which families a viewer may open: canSeeFamily in access-policy.ts.
export default async function OneFamilyPage({ params }: { params: Promise<{ id: string }> }) {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  const family = await findVisibleFamily(viewer, id);
  if (!family) notFound();

  if (canManageFamily(viewer, family)) {
    const [data, storage] = await Promise.all([getFamilyAdminData(), familyStorageViews([family.id], loadFamilyStorage)]);
    const one = onlyFamily(data, family.id);
    if (!one) notFound();
    return (
      <FamilyManage
        key={family.id}
        {...one}
        colors={resolvePersonColors(data.people)}
        viewerEmail={viewer.email}
        storage={storage[family.id]}
      />
    );
  }

  const [people, own, storage, counts] = await Promise.all([
    getVisiblePeople(viewer),
    getOwnFamilies(viewer),
    familyStorageViews([family.id], loadFamilyStorage),
    vacationCountLines([family.id]),
  ]);
  return (
    <FamilyView key={family.id} families={[family]} people={people} storage={storage} own={own} counts={counts} />
  );
}
