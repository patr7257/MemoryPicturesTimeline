import type { Metadata } from "next";
import { eq } from "drizzle-orm";

import { SignOutButton } from "@/components/auth/SignOutButton";
import { NameRow } from "@/components/settings/NameRow";
import { SettingsCard, SettingsPage, SettingsRow } from "@/components/settings/parts";
import { getDb } from "@/db";
import { people } from "@/db/schema";
import { getViewer } from "@/lib/access";
import { getViewerFamilies } from "@/lib/family-queries";

export const metadata: Metadata = { title: "Settings" };

export default async function ProfilePage() {
  const viewer = await getViewer();
  const [person, families] = await Promise.all([
    viewer.personId ? getDb().query.people.findFirst({ where: eq(people.id, viewer.personId) }) : undefined,
    getViewerFamilies(viewer),
  ]);
  // A super admin can see more families than the ones they are in.
  const own = families.filter((f) => viewer.familyIds.includes(f.id)).map((f) => f.name);

  return (
    <SettingsPage title="Profile">
      <SettingsCard>
        <NameRow name={viewer.name} />
        <SettingsRow label="Email">
          <p>{viewer.email}</p>
          <p className="text-sm">You log in with this address. It cannot be changed here.</p>
        </SettingsRow>
        <SettingsRow label="In the family">
          {person ? (
            <p>
              {person.name}
              {own.length > 0 && `, in ${own.join(" and ")}`}
            </p>
          ) : (
            <p>Your login is not linked to a person yet</p>
          )}
        </SettingsRow>
        {viewer.role === "super_admin" && <SettingsRow label="Role">Admin of the whole site</SettingsRow>}
      </SettingsCard>
      <SignOutButton />
    </SettingsPage>
  );
}
