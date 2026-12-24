import type { Metadata } from "next";
import Link from "next/link";

import { getViewer } from "@/lib/access";
import { isSuperAdmin } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { getVisibleTripOptions } from "@/lib/queries";
import { countUnsorted } from "@/lib/unsorted-queries";
import { UploadForm } from "@/components/upload/UploadForm";

export const metadata: Metadata = { title: "Upload images" };

export default async function UploadPage() {
  const viewer = await getViewer();
  const { active, activeOnly, people } = await getFamilyScope(viewer);
  const [tripOptions, unsorted] = await Promise.all([
    getVisibleTripOptions(viewer, { familyId: active?.id ?? null, personIds: [], match: "any" }),
    countUnsorted(viewer),
  ]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <h1 className="font-hand pb-6 text-4xl leading-none sm:text-5xl">Upload images</h1>
      {unsorted > 0 && (
        <p className="pb-6 text-sm">
          <Link href="/unsorted" className="text-primary underline underline-offset-2">
            {unsorted} {unsorted === 1 ? "photo is" : "photos are"} waiting in Unsorted
          </Link>
        </p>
      )}
      <UploadForm trips={tripOptions} people={people} viewerPersonId={viewer.personId} families={activeOnly}
        isSuperAdmin={isSuperAdmin(viewer)}
      />
    </main>
  );
}
