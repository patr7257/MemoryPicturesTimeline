"use client";

import { useMemo } from "react";

import { CountriesView } from "@/components/countries/CountriesView";
import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { demoCountries } from "@/lib/demo/views";

import { useDemoFilter } from "./use-demo-filter";

export function CountriesScreen() {
  const { parsed } = useDemoFilter();
  const { resolved, view } = useMemo(() => demoCountries(parsed), [parsed]);
  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      <h1 className="font-hand text-4xl leading-none sm:text-5xl">Countries</h1>
      <CountriesView
        data={view}
        selectionKey={`${view.mode}:${resolved.selection.personIds.join(",")}`}
        filter={<PeopleFilter pathname="/countries" resolved={resolved} emptyAs="none" matching={false} />}
      />
    </main>
  );
}
