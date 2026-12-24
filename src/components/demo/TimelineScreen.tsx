"use client";

import { useMemo } from "react";
import { Camera } from "lucide-react";

import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { FlightProvider } from "@/components/globe/FlightProvider";
import { TimelineHeader } from "@/components/timeline/TimelineHeader";
import { TimelineView } from "@/components/timeline/TimelineView";
import { demoTimeline } from "@/lib/demo/views";

import { useDemoFilter } from "./use-demo-filter";

export function TimelineScreen() {
  const { resolved } = useDemoFilter();
  const { years, totalTrips } = useMemo(() => demoTimeline(resolved.selection), [resolved]);
  return (
    <FlightProvider>
      <main>
        {totalTrips > 0 ? (
          <TimelineView years={years} totalTrips={totalTrips} resolved={resolved} />
        ) : (
          <>
            <TimelineHeader subtitle="No vacations." />
            <PeopleFilter pathname="/timeline" resolved={resolved} />
            <section className="mx-auto max-w-md px-6 py-20 text-center">
              <Camera className="mx-auto size-10 text-muted-foreground" aria-hidden />
              <p className="font-hand mt-4 text-3xl">No vacations with all of these people yet.</p>
              <p className="mt-2 text-sm text-muted-foreground">Pick other people, or nobody, to see more vacations.</p>
            </section>
          </>
        )}
      </main>
    </FlightProvider>
  );
}
