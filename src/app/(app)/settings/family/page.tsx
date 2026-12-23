import type { Metadata } from "next";
import Link from "next/link";

import { FamilyChoice } from "@/components/settings/FamilyChoice";
import { SettingsPage } from "@/components/settings/parts";
import { getViewer } from "@/lib/access";
import { getFamilyScope } from "@/lib/active-family-queries";
import { getVisiblePeople } from "@/lib/family-queries";

export const metadata: Metadata = { title: "My family" };

export default async function MyFamilyPage() {
  const viewer = await getViewer();
  const [{ families, active }, people] = await Promise.all([getFamilyScope(viewer), getVisiblePeople(viewer)]);
  const names = new Map(people.map((p) => [p.id, p.name]));
  return (
    <SettingsPage
      title="My family"
      intro={
        families.length > 1
          ? "The whole site shows the family you pick here: its people, and the vacations they were on. New vacations are stored with it. You can also switch in the menu behind your initial."
          : undefined
      }
    >
      {families.length === 0 ? (
        <p>You are not in a family yet.</p>
      ) : (
        <FamilyChoice
          activeId={active?.id ?? null}
          families={families.map((f) => ({ id: f.id, name: f.name, people: f.memberIds.flatMap((id) => names.get(id) ?? []).join(", ") }))}
        />
      )}
      <Link href="/family" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
        See the people in your families
      </Link>
    </SettingsPage>
  );
}
