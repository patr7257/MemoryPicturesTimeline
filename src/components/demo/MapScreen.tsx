"use client";

import { useMemo } from "react";

import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { PhotosMap } from "@/components/map/PhotosMap";
import { demoMapPhotos } from "@/lib/demo/views";

import { useDemoFilter } from "./use-demo-filter";

export function MapScreen() {
  const { resolved } = useDemoFilter();
  const photos = useMemo(() => demoMapPhotos(resolved.selection), [resolved]);
  return (
    <main className="md:pb-12">
      <h1 className="mx-auto max-w-5xl px-4 pt-6 pb-1 font-hand text-4xl leading-none sm:px-6 sm:text-5xl">Map</h1>
      <PeopleFilter pathname="/map" resolved={resolved} />
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <PhotosMap photos={photos} />
        {photos.length === 0 && (
          <p className="font-hand pt-6 text-center text-2xl text-muted-foreground">
            No photos with a location for these people yet.
          </p>
        )}
      </div>
    </main>
  );
}
