import type { Metadata } from "next";
import { UnsortedGrid } from "@/components/upload/UnsortedGrid";
import { getViewer } from "@/lib/access";
import { getVisibleTripOptions } from "@/lib/queries";
import { getUnsortedPhotos } from "@/lib/unsorted-queries";

export const metadata: Metadata = { title: "Unsorted" };

export default async function UnsortedPage() {
  const viewer = await getViewer();
  const [photos, trips] = await Promise.all([getUnsortedPhotos(viewer), getVisibleTripOptions(viewer)]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="font-hand pb-2 text-4xl leading-none sm:text-5xl">Unsorted</h1>
      <p className="pb-6 text-sm text-muted-foreground">
        Photos uploaded with &quot;Sort later&quot;, in the order they were shot. Until they are moved into a
        vacation, only you and the people who run the site can see them.
      </p>
      <UnsortedGrid photos={photos} trips={trips} />
    </main>
  );
}
