import type { Metadata, Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getViewer } from "@/lib/access";
import { canAdminister } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { familyAddress } from "@/lib/family-admin";

export const metadata: Metadata = { title: "My family" };

// Leads to the page of the active family. Only someone in no family stays here.
export default async function FamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[]; family?: string | string[] }>;
}) {
  const viewer = await getViewer();
  const [{ invite, family }, { families, active }] = await Promise.all([searchParams, getFamilyScope(viewer)]);
  const superAdmin = canAdminister(viewer);
  const to = familyAddress({
    superAdmin,
    activeId: active?.id ?? null,
    familyIds: families.map((f) => f.id),
    invite,
    family,
  });
  if (to) redirect(to as Route);

  return (
    <main className="mx-auto max-w-xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      <h1 className="font-hand mb-5 text-4xl leading-none sm:text-5xl">My family</h1>
      <div className="rounded-lg border border-dashed p-4 text-base text-muted-foreground">
        {superAdmin ? (
          <p>
            There is no family yet.{" "}
            <Link href={"/admin#families" as Route} className="font-semibold text-foreground underline underline-offset-4">
              Create the first one
            </Link>
          </p>
        ) : viewer.personId === null ? (
          <p>Your login is not linked to a person yet. Ask an admin to do that, and your family shows up here.</p>
        ) : (
          <p>You are not in a family yet. When an admin adds you to one, you see the people in it here.</p>
        )}
      </div>
    </main>
  );
}
