"use client";

import { useMemo } from "react";

import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { SlideshowLauncher } from "@/components/slideshow/SlideshowLauncher";
import { demoSlideshow } from "@/lib/demo/views";
import { selectionTitle } from "@/lib/slideshow";

import { useDemoFilter } from "./use-demo-filter";

export function SlideshowScreen() {
  const { resolved } = useDemoFilter();
  const { personIds, match } = resolved.selection;
  const { photos, vacations } = useMemo(() => demoSlideshow(resolved.selection), [resolved]);
  const names = resolved.people.filter((p) => personIds.includes(p.id)).map((p) => p.name);
  return (
    <main className="mx-auto max-w-3xl space-y-3 px-4 py-6 sm:px-6 md:space-y-6">
      <h1 className="font-hand text-4xl leading-none sm:text-5xl">
        Slideshow: {selectionTitle(names)}
        {match === "all" && names.length > 1 && ", together"}
      </h1>
      <div className="[&>nav]:max-w-none [&>nav]:px-0 [&>nav]:py-0">
        <PeopleFilter pathname="/slideshow" resolved={resolved} />
      </div>
      <SlideshowLauncher
        key={`${match}:${personIds.join(",")}`}
        photos={photos}
        vacations={vacations}
        // Read by a TV only, and the example does not cast.
        scope={{ personIds }}
      />
    </main>
  );
}
