"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/vacations/ResponsiveDialog";
import { formatTripDates } from "@/lib/dates";
import type { PassportView, Stamp } from "@/lib/passport/types";
import { dateLabel } from "./BookPages";
import { StampArt } from "./stamps/StampArt";

function visitLine(stamp: Stamp): string {
  if (stamp.trip === null) return "Marked on the countries map";
  return stamp.visit > 1 ? `Visit number ${stamp.visit}` : "First visit";
}

export function StampCard({
  stamp,
  view,
  onClose,
}: {
  stamp: Stamp | null;
  view: PassportView;
  onClose: () => void;
}) {
  // Keeps its content while it slides away.
  const [last, setLast] = useState(stamp);
  if (stamp && stamp !== last) setLast(stamp);
  const shown = stamp ?? last;
  if (!shown) return null;
  const design = view.designs[shown.countryKey];
  const trip = shown.trip;
  const label = dateLabel(shown);
  return (
    <ResponsiveDialog
      open={stamp !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={trip?.title ?? shown.countryName}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          {design && (
            <div className="shrink-0" aria-hidden>
              <StampArt stamp={shown} design={design} size={104} />
            </div>
          )}
          <div className="min-w-0 text-base leading-snug wrap-anywhere">
            {trip && <p>{[shown.place, shown.countryName].filter(Boolean).join(", ")}</p>}
            <p>{trip ? formatTripDates(trip.startDate, trip.endDate) : label === "no date" ? "No date" : label}</p>
            <p className="text-sm text-muted-foreground">{visitLine(shown)}</p>
          </div>
        </div>
        <Button
          nativeButton={false}
          className="h-12 w-full text-base font-bold"
          render={<Link href={trip ? `/trips/${trip.id}` : `/countries?person=${view.person.id}`} />}
        >
          {trip ? "Open vacation" : "Open countries"}
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
