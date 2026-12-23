import type { Metadata } from "next";
import Link from "next/link";

import { getViewer } from "@/lib/access";
import { isSuperAdmin } from "@/lib/access-policy";
import { getViewerFamilies, getVisiblePeople } from "@/lib/family-queries";
import { getVisibleTripOptions } from "@/lib/queries";
import { countUnsorted } from "@/lib/unsorted-queries";
import { UploadForm } from "@/components/upload/UploadForm";

export const metadata: Metadata = { title: "Add photos" };

export default async function UploadPage() {
  const viewer = await getViewer();
  const [tripOptions, people, families, unsorted] = await Promise.all([
    getVisibleTripOptions(viewer),
    getVisiblePeople(viewer),
    getViewerFamilies(viewer),
    countUnsorted(viewer),
  ]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <h1 className="font-hand pb-6 text-4xl leading-none sm:text-5xl">Add photos</h1>
      {unsorted > 0 && (
        <p className="pb-6 text-sm">
          <Link href="/unsorted" className="text-primary underline underline-offset-2">
            {unsorted} {unsorted === 1 ? "photo is" : "photos are"} waiting in Unsorted
          </Link>
        </p>
      )}
      <UploadForm trips={tripOptions} people={people} viewerPersonId={viewer.personId} families={families}
        isSuperAdmin={isSuperAdmin(viewer)}
      />
    </main>
  );
}
