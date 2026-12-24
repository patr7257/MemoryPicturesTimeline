"use client";

// The scrapbook timeline: a year jump control, sticky year markers, trips
// alternating around a center spine (single left column on phones), and a warm
// "beam" that grows down the spine as you scroll.
import { useMemo, useRef } from "react";
import { MotionConfig, motion, useScroll, useSpring } from "motion/react";
import { Camera, MapPin } from "lucide-react";

import { useTimelineCastView } from "@/components/cast/useCastPageViews";

import type { TimelineYear } from "@/lib/queries";
import { formatTripDates } from "@/lib/dates";
import { tripHref } from "@/lib/demo/ids";
import { rotationFor } from "@/lib/scrapbook";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { PhotoCluster } from "./PhotoCluster";
import { YearChips, YearRail, useYearSpy, yearAnchor } from "./YearNav";

export function Timeline({ years }: { years: TimelineYear[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.7", "end 0.9"],
  });
  const beam = useSpring(scrollYProgress, { stiffness: 60, damping: 20 });
  const yearList = useMemo(() => years.map((y) => y.year), [years]);
  const spy = useYearSpy(yearList);
  const tripIds = useMemo(() => years.flatMap((y) => y.trips.map((t) => t.id)), [years]);
  useTimelineCastView(ref, tripIds);

  return (
    <MotionConfig reducedMotion="user">
      <YearChips years={yearList} spy={spy} />
      {/* The page column. From xl up a grid: the year rail in a 6rem first
          column, the timeline body in the rest. With a single year there is
          no rail (YearRail renders nothing), so no grid: the body takes the
          full width. Clipped sideways so a tilted card can never widen the
          page; sticky still works (clip is no scroll container). */}
      <div
        className={cn(
          "mx-auto max-w-5xl overflow-x-clip px-4 pt-6 pb-8 sm:px-6 md:pb-24",
          yearList.length > 1 && "xl:grid xl:grid-cols-[6rem_minmax(0,1fr)] xl:gap-x-6",
        )}
      >
        <YearRail years={yearList} spy={spy} />
        <div ref={ref} className="relative min-w-0">
          {/* spine + beam */}
          <div className="absolute inset-y-0 left-3 w-px bg-border md:left-1/2" aria-hidden>
            <motion.div
              className="absolute inset-x-0 top-0 origin-top bg-primary"
              style={{ scaleY: beam, height: "100%", width: "3px", marginLeft: "-1px" }}
            />
          </div>

          {years.map(({ year, trips }) => (
            <section
              key={year}
              id={yearAnchor(year)}
              className="scroll-mt-[calc(3.5rem+env(safe-area-inset-top)+4rem)] xl:scroll-mt-[calc(3.5rem+env(safe-area-inset-top)+1rem)]"
            >
              {/* Sticky from md up; on phones the chip row already shows the year. */}
              <div className="z-20 mb-6 flex justify-start md:sticky md:top-[calc(3.5rem+env(safe-area-inset-top)+4rem)] md:justify-center xl:top-[calc(3.5rem+env(safe-area-inset-top)+0.75rem)]">
                <span
                  className="font-hand inline-block bg-card px-4 py-0.5 text-4xl shadow-[0_2px_8px_var(--paper-shadow)] sm:px-5 sm:py-1 sm:text-5xl"
                  style={{ rotate: `${rotationFor(String(year), 2)}deg` }}
                >
                  {year}
                </span>
              </div>

              {trips.map((trip, i) => {
                const left = i % 2 === 0;
                return (
                  <article
                    key={trip.id}
                    data-trip-id={trip.id}
                    className={`relative mb-14 pl-12 sm:mb-16 sm:pl-14 md:w-1/2 md:pl-0 ${
                      left ? "md:pr-12 md:text-right" : "md:ml-auto md:pl-12"
                    }`}
                  >
                    {/* dot on the spine */}
                    <span
                      aria-hidden
                      className={`absolute top-2 left-3 size-3 -translate-x-1/2 rounded-full border-2 border-primary bg-background md:left-auto ${
                        left ? "md:-right-1.5 md:translate-x-1/2" : "md:-left-1.5 md:-translate-x-1/2"
                      }`}
                    />
                    {/* A plain link: the flight is only for "Open" on the globe. */}
                    <Link href={tripHref(trip.id)} className="group block">
                      <h3 className="font-hand text-3xl leading-tight break-words group-hover:text-primary">
                        {trip.title}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {formatTripDates(trip.startDate, trip.endDate)}
                      </p>
                      <p
                        className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground ${left ? "md:justify-end" : ""}`}
                      >
                        {trip.locationName && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" />
                            {trip.locationName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Camera className="size-3.5" />
                          {trip.photoCount}
                        </span>
                      </p>
                      {trip.people.length > 0 && (
                        <p className={`mt-2 flex flex-wrap gap-1.5 ${left ? "md:justify-end" : ""}`}>
                          {trip.people.map((p) => (
                            <span
                              key={p.id}
                              className="font-hand inline-block bg-accent px-2 py-0.5 text-sm text-accent-foreground shadow-sm"
                              style={{ rotate: `${rotationFor(p.id, 3)}deg` }}
                            >
                              {p.name}
                            </span>
                          ))}
                        </p>
                      )}
                      <PhotoCluster
                        photos={trip.previewPhotos.map((p) => ({
                          id: p.id,
                          width: p.width,
                          height: p.height,
                          blurhash: p.blurhash,
                          caption: p.city,
                        }))}
                      />
                    </Link>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      </div>
    </MotionConfig>
  );
}
