import type { Metadata, Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SettingsPage } from "@/components/settings/parts";
import { getViewer } from "@/lib/access";
import { canAdminister } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { familyAddress } from "@/lib/family-admin";

export const metadata: Metadata = { title: "My family" };

type Param = string | string[] | undefined;

// Leads to the page of the active family. Only someone in no family stays here.
export default async function MyFamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: Param; family?: Param; tab?: Param }>;
}) {
  const viewer = await getViewer();
  const [{ invite, family, tab }, { families, active }] = await Promise.all([searchParams, getFamilyScope(viewer)]);
  const superAdmin = canAdminister(viewer);
  const to = familyAddress({
    superAdmin,
    activeId: active?.id ?? null,
    familyIds: families.map((f) => f.id),
    invite,
    family,
    tab,
  });
  if (to) redirect(to as Route);

  return (
    <SettingsPage title="My family">
      {superAdmin ? (
        <p>
          There is no family yet.{" "}
          <Link href={"/admin#families" as Route} className="font-semibold underline underline-offset-4">
            Create the first one
          </Link>
        </p>
      ) : viewer.personId === null ? (
        <p>Your login is not linked to a person yet. Ask an admin to do that, and your family shows up here.</p>
      ) : (
        <p>You are not in a family yet. When an admin adds you to one, you see the people in it here.</p>
      )}
    </SettingsPage>
  );
}
