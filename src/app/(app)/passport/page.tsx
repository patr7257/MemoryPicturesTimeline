import type { Metadata } from "next";

import { PassportScreen } from "@/components/passport/PassportScreen";
import { getViewer } from "@/lib/access";
import { getPassportView } from "@/lib/passport/queries";

export const metadata: Metadata = { title: "Passport" };

export default async function PassportPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string | string[] }>;
}) {
  const viewer = await getViewer();
  const { person } = await searchParams;
  const asked = typeof person === "string" ? person : null;
  // Someone the viewer may not see behaves as absent: their own passport.
  const view =
    (asked === null ? null : await getPassportView(viewer, asked)) ?? (await getPassportView(viewer, null));

  if (view === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-24 sm:px-6">
        <h1 className="font-hand text-4xl">Passport</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You are not linked to a person yet, so you have no passport of your own. An admin can link you
          under Admin, People.
        </p>
      </main>
    );
  }
  return <PassportScreen key={view.person.id} view={view} />;
}
