import type { Metadata } from "next";

import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { SlideshowLauncher } from "@/components/slideshow/SlideshowLauncher";
import { getViewer } from "@/lib/access";
import { getFamilyScope } from "@/lib/active-family-queries";
import { type FilterParams, parseFilterParams, resolveFilter } from "@/lib/person-filter";
import { selectionTitle } from "@/lib/slideshow";
import { getSlideshowPhotos, getSlideshowVacations } from "@/lib/slideshow-queries";

export const metadata: Metadata = { title: "Slideshow" };
export const dynamic = "force-dynamic";

// /slideshow?person=<id>&match=all: photos (and, for the vacation
// slideshow, the vacations with their notes) of the active family's
// vacations, narrowed like the timeline.
export default async function SlideshowPage({
  searchParams,
}: {
  searchParams: Promise<FilterParams>;
}) {
  const viewer = await getViewer();
  const { selection } = parseFilterParams(await searchParams);
  const { active, people } = await getFamilyScope(viewer);
  const resolved = resolveFilter({ selection, people });
  const { effective, selection: picked } = resolved;
  const filter = { familyId: active?.id ?? null, ...picked };
  const together = picked.match === "all" && picked.personIds.length > 1;

  const [photoResult, vacations] = await Promise.all([
    getSlideshowPhotos(viewer, filter),
    getSlideshowVacations(viewer, filter),
  ]);
  const photos = photoResult ?? [];
  const names = effective
    ? people.filter((p) => effective.includes(p.id)).map((p) => p.name)
    : [];

  return (
    <main className="mx-auto max-w-3xl space-y-3 px-4 py-6 sm:px-6 md:space-y-6">
      <h1 className="font-hand text-4xl leading-none sm:text-5xl">Slideshow: {selectionTitle(names)}{together && ", together"}</h1>

      <div className="[&>nav]:max-w-none [&>nav]:px-0 [&>nav]:py-0">
        <PeopleFilter pathname="/slideshow" resolved={resolved} />
      </div>

      <SlideshowLauncher
        key={`${active?.id}:${picked.match}:${effective?.join(",") ?? "all"}`}
        photos={photos}
        vacations={vacations}
        scope={{
          personIds: picked.personIds,
          ...(active ? { familyId: active.id } : {}),
          ...(together ? { match: "all" } : {}),
        }}
      />
    </main>
  );
}
