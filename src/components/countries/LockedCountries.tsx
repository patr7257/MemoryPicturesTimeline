// The Countries page for someone whose plan does not hold it: the real page with the
// map of the example's made-up family, and what is kept of their own as a number.
import { CountriesView } from "@/components/countries/CountriesView";
import { UpgradeButton } from "@/components/upgrade/useUpgrade";
import { DEMO_PEOPLE } from "@/lib/demo/data";
import { demoCountries } from "@/lib/demo/views";

export function LockedCountries({ kept }: { kept: number }) {
  const example = DEMO_PEOPLE[0];
  const { view } = demoCountries({ selection: { personIds: [example.id], match: "any" }, bare: false });
  return (
    <>
      <div className="mt-4 flex flex-col items-start gap-3 border border-border bg-card p-4">
        <p className="text-pretty">
          Your own map of everywhere you have been, filled in from your vacations. Below is an example, with a made-up person.
        </p>
        {kept > 0 && (
          <p className="text-pretty">
            Your own map has {kept === 1 ? "1 country" : `${kept} countries`} already. It is kept for you, and nothing on it is deleted.
          </p>
        )}
        <UpgradeButton feature="countries">What is in it</UpgradeButton>
      </div>
      <CountriesView
        data={view}
        selectionKey="example"
        filter={<p className="flex min-h-11 items-center text-sm font-semibold md:pointer-fine:min-h-8">Example: {example.name}</p>}
      />
    </>
  );
}
