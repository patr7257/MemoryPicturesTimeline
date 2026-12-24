"use client";

// Filter by who was there. The selection lives in the URL: chips are links on
// wider screens, and on a phone one button opens the list (PickSheet). With two
// or more people it also asks whether any or all of them must have been there.
// Turning everyone off is the empty selection; `emptyAs` says what the page does
// with it ("bare" = no filter, "none" = `pick=none`, show nothing).
import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";

import { useAppHref } from "@/components/demo/DemoProvider";
import {
  filterQuery,
  MAX_PEOPLE_FILTER,
  selectionLabel,
  togglePerson,
  type FilterSelection,
  type Match,
  type ResolvedFilter,
} from "@/lib/person-filter";
import { useLocked } from "@/components/upgrade/UpgradeProvider";
import { cn } from "@/lib/utils";

import { PickSheet } from "./PickSheet";

export type FilterPath = "/timeline" | "/map" | "/vacations" | "/slideshow" | "/countries";

const MATCHES: readonly { key: Match; label: string }[] = [
  { key: "any", label: "Any of them" },
  { key: "all", label: "All of them" },
];

const segment = (on: boolean) =>
  cn(
    "inline-flex min-h-11 flex-1 items-center justify-center px-4 text-sm whitespace-nowrap transition-colors md:pointer-fine:min-h-8 md:px-3",
    on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
  );

export function PeopleFilter({
  pathname,
  resolved,
  keep,
  emptyAs,
  // Off where the picked people are compared instead of matched (Countries).
  matching = true,
}: {
  pathname: FilterPath;
  resolved: ResolvedFilter;
  keep?: Record<string, string | string[]>;
  emptyAs?: "bare" | "none";
  matching?: boolean;
}) {
  const router = useRouter();
  const toHref = useAppHref();
  const { people, selection } = resolved;
  const [draftMatch, setDraftMatch] = useState(selection.match);
  // Comparing people needs a plan. Without it a tap changes whose map it is.
  const single = useLocked("countries_together") !== null && !matching;
  if (people.length === 0) return null;

  const hrefFor = (next: FilterSelection) => ({ pathname: toHref(pathname), query: { ...keep, ...filterQuery(next, { emptyAs }) } });
  const names = people.filter((p) => selection.personIds.includes(p.id)).map((p) => p.name);
  const several = matching && selection.personIds.length > 1;

  function apply(personIds: string[]) {
    const { query } = hrefFor({ personIds, match: draftMatch });
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) for (const v of [value].flat()) if (v) params.append(key, v);
    router.push(`${toHref(pathname)}${params.size > 0 ? `?${params}` : ""}` as Route);
  }

  return (
    <nav aria-label="Filter by person" className="mx-auto max-w-5xl px-4 pt-2 pb-3 sm:px-6 md:pt-3">
      <div className="md:hidden">
        <PickSheet
          key={`${selection.personIds.join()}:${selection.match}`}
          // On Countries the button shares its line, and the names need the room.
          Icon={matching ? Users : undefined}
          title="Who was there"
          label={`${selectionLabel(names, emptyAs === "none" ? "Pick people" : "Everyone")}${several && selection.match === "all" ? ", together" : ""}`}
          options={people.map((p) => ({ id: p.id, label: p.name }))}
          value={selection.personIds}
          multiple={!single}
          max={MAX_PEOPLE_FILTER}
          onPick={apply}
          extra={(ids) =>
            matching && ids.length > 1 ? (
              <div role="group" aria-label="Show vacations with" className="flex border border-border p-0.5">
                {MATCHES.map((m) => (
                  <button key={m.key} type="button" aria-pressed={draftMatch === m.key} onClick={() => setDraftMatch(m.key)} className={segment(draftMatch === m.key)}>
                    {m.label}
                  </button>
                ))}
              </div>
            ) : null
          }
        />
      </div>

      <div className="hidden flex-wrap items-center gap-2 md:flex">
        <ul aria-label="People" className="contents">
          {people.map((p) => {
            const on = selection.personIds.includes(p.id);
            return (
              <li key={p.id}>
                <Link
                  href={hrefFor({ ...selection, personIds: single && !on ? [p.id] : togglePerson(selection.personIds, p.id) })}
                  prefetch={false}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center border px-4 text-sm transition-colors pointer-fine:min-h-8 pointer-fine:px-3",
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                  )}
                >
                  {p.name}
                </Link>
              </li>
            );
          })}
        </ul>
        {several && (
          <div role="group" aria-label="Show vacations with" className="flex border border-border bg-card p-0.5">
            {MATCHES.map((m) => (
              <Link
                key={m.key}
                href={hrefFor({ ...selection, match: m.key })}
                prefetch={false}
                scroll={false}
                aria-current={selection.match === m.key ? "true" : undefined}
                className={segment(selection.match === m.key)}
              >
                {m.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
