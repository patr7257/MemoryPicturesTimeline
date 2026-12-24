import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CountriesView, type CountriesViewProps } from "@/components/countries/CountriesView";
import { LockedCountries } from "@/components/countries/LockedCountries";
import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { getViewer } from "@/lib/access";
import { canSeeCountries } from "@/lib/access-policy";
import { countOwnCountries, getPersonCountries, getPersonTarget, getVisitedByPerson } from "@/lib/country-queries";
import { mayUse } from "@/lib/feature-access";
import { getFamilyScope } from "@/lib/active-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { MAX_PEOPLE_FILTER, onlyOne, parseFilterParams, resolveFilter, type FilterParams } from "@/lib/person-filter";

const PICK_SOMEONE = "Pick people to see their map.";

export const metadata: Metadata = { title: "Countries" };

export default async function CountriesPage({ searchParams }: { searchParams: Promise<FilterParams> }) {
  const viewer = await getViewer();
  if (!(await mayUse(viewer, "countries"))) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
        <h1 className="font-hand text-4xl leading-none sm:text-5xl">Countries</h1>
        <LockedCountries kept={await countOwnCountries(viewer)} />
      </main>
    );
  }
  const params = await searchParams;
  const { people } = await getFamilyScope(viewer);

  // The bare URL is the viewer's own map with their own chip on, or everyone's
  // when the viewer is not in the active family. Turning the
  // last chip off gives `pick=none` (emptyAs "none"), which is not bare, so
  // it shows the empty map. Ids the viewer may not see are dropped by
  // resolveFilter and behave as absent.
  const parsed = parseFilterParams(params);
  const ownId = viewer.personId;
  const ownVisible = ownId !== null && people.some((p) => p.id === ownId);
  const asked = parsed.bare
    ? { personIds: ownVisible ? [ownId] : people.slice(0, MAX_PEOPLE_FILTER).map((p) => p.id), match: "any" as const }
    : parsed.selection;
  const selection = (await mayUse(viewer, "countries_together")) ? asked : onlyOne(asked, ownId);
  const resolved = resolveFilter({ selection, people });
  const effective = resolved.effective ?? [];

  let view: CountriesViewProps;
  if (effective.length === 0) {
    view = { mode: "empty", message: PICK_SOMEONE };
  } else if (effective.length === 1) {
    const target = await getPersonTarget(effective[0]);
    if (!target || !canSeeCountries(viewer, target)) notFound();
    const { tier, marks } = await getPersonCountries(viewer, target);
    view = { mode: "single", person: { id: target.id, name: target.name }, tier, marks };
  } else {
    // Visited rows only, and only for people the viewer may see.
    const visited = await getVisitedByPerson(viewer, effective);
    const colors = resolvePersonColors(people);
    const nameOf = new Map(people.map((p) => [p.id, p.name]));
    view = {
      mode: "multi",
      people: effective
        .filter((id) => visited[id] !== undefined && colors[id] !== undefined)
        .map((id) => ({ id, name: nameOf.get(id) ?? "", color: colors[id], visited: visited[id] })),
    };
  }
  const viewKey = view.mode === "empty" ? "empty" : `${view.mode}:${effective.join(",")}`;

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      <h1 className="font-hand text-4xl leading-none sm:text-5xl">Countries</h1>
      {viewer.personId === null && (
        <p className="mt-2 text-sm text-muted-foreground">
          You are not linked to a person yet, so you have no map of your own. An admin can link you
          under Admin, People.
        </p>
      )}
      <CountriesView
        data={view}
        selectionKey={viewKey}
        filter={<PeopleFilter pathname="/countries" resolved={resolved} emptyAs="none" matching={false} />}
      />
    </main>
  );
}
