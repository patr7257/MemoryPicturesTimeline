import type { Metadata } from "next";
import { eq } from "drizzle-orm";

import { SignOutButton } from "@/components/auth/SignOutButton";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { SettingsCard, SettingsPage, SettingsRow } from "@/components/settings/parts";
import { getDb } from "@/db";
import { people } from "@/db/schema";
import { getViewer } from "@/lib/access";
import { getViewerFamilies } from "@/lib/family-queries";
import { getOwnProfile } from "@/lib/profile-queries";

export const metadata: Metadata = { title: "Settings" };

export default async function ProfilePage() {
  const viewer = await getViewer();
  const [person, families, profile] = await Promise.all([
    viewer.personId ? getDb().query.people.findFirst({ where: eq(people.id, viewer.personId) }) : undefined,
    getViewerFamilies(viewer),
    getOwnProfile(viewer),
  ]);
  // A super admin can see more families than the ones they are in.
  const own = families.filter((f) => viewer.familyIds.includes(f.id)).map((f) => f.name);

  return (
    <SettingsPage title="Profile">
      <ProfileForm name={viewer.name} email={viewer.email} person={profile} />
      <SettingsCard>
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
