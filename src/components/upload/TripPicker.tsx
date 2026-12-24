"use client";

import { PickSheet, type PickOption } from "@/components/filter/PickSheet";
import type { TripOption } from "@/lib/queries";
import { searchTrips } from "@/lib/trip-search";
import { searchKeeping } from "@/lib/vacations-view";

export const NEW_TRIP = "new";
// Upload without a vacation: the photos wait in Unsorted.
export const SORT_LATER = "sort-later";

function describe(t: TripOption): string {
  return [t.startDate.slice(0, 4), t.locationName].filter(Boolean).join(" · ");
}

// The picklist of vacations, plus a "new vacation" row (and, on upload, a "sort
// later" row). Those two stay whatever is searched for.
export function TripPicker({
  options,
  value,
  onChange,
  disabled,
  allowNew = true,
  allowSortLater = false,
  label = "Adding to",
}: {
  options: TripOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  allowNew?: boolean;
  allowSortLater?: boolean;
  label?: string;
}) {
  const rows: PickOption[] = [
    ...(allowSortLater
      ? [{ id: SORT_LATER, label: "Sort later", detail: "Album pages and mixed photos: no vacation yet, no date or place" }]
      : []),
    ...options.map((t) => ({ id: t.id, label: t.title, detail: describe(t) })),
    ...(allowNew ? [{ id: NEW_TRIP, label: "New vacation..." }] : []),
  ];
  const chosen = rows.find((r) => r.id === value);

  return (
    <PickSheet
      id="trip"
      title={label}
      name={label}
      label={chosen ? [chosen.label, value === SORT_LATER ? "" : chosen.detail].filter(Boolean).join(", ") : "Choose a vacation"}
      options={rows}
      value={[value]}
      onPick={([id]) => onChange(id)}
      disabled={disabled}
      searchFrom={0}
      search={(q) => searchKeeping(rows, searchTrips(options, q), [SORT_LATER, NEW_TRIP])}
    />
  );
}
