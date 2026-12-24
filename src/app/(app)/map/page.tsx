import type { Metadata } from "next";
import { getViewer } from "@/lib/access";
import { getFamilyScope } from "@/lib/active-family-queries";
import { getMapPhotos } from "@/lib/queries";
import { type FilterParams, parseFilterParams, resolveFilter } from "@/lib/person-filter";
import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { PhotosMap } from "@/components/map/PhotosMap";

export const metadata: Metadata = { title: "Map" };

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<FilterParams>;
}) {
  const viewer = await getViewer();
  const { selection } = parseFilterParams(await searchParams);
  const { active, people } = await getFamilyScope(viewer);
  const resolved = resolveFilter({ selection, people });
  const photos = await getMapPhotos(viewer, { familyId: active?.id ?? null, ...resolved.selection });

  return (
    <main className="md:pb-12">
      <h1 className="mx-auto max-w-5xl px-4 pt-6 pb-1 font-hand text-4xl leading-none sm:px-6 sm:text-5xl">Map</h1>
      <PeopleFilter pathname="/map" resolved={resolved} />
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <PhotosMap photos={photos} />
        {photos.length === 0 && (
          <p className="font-hand pt-6 text-center text-2xl text-muted-foreground">
            {resolved.effective !== null
              ? "No photos with a location for these people yet."
              : "No photos with a location yet."}
          </p>
        )}
      </div>
    </main>
  );
}
