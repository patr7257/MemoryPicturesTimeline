"use client";

// The list of who can see a vacation: the people of one family, with "Everyone"
// and "Nobody" on top. Someone who was there is shown as seeing it already, not
// as a box. Controlled, and used before a vacation is saved (NewVacationSharing)
// and after (ShareWithPeople). The server decides who may be picked.
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { familyLabel } from "@/lib/family-label";
import { shareWithAll, shareWithNobody, type SeesBecause, type SharePerson } from "@/lib/share-rules";
import { toggleId } from "@/lib/vacations-view";

const BECAUSE: Record<Exclude<SeesBecause, null>, string> = {
  there: "Was there",
  added: "Added it",
  you: "You",
};

type Named = { id: string; name: string };

export function ShareList({
  family,
  people,
  outside = [],
  selected,
  onChange,
  disabled = false,
}: {
  family: { name: string; selfRun?: boolean } | null;
  people: SharePerson[];
  outside?: Named[];
  selected: string[];
  onChange: (personIds: string[]) => void;
  disabled?: boolean;
}) {
  const open = people.filter((p) => p.sees === null);
  const all = open.every((p) => selected.includes(p.id));
  const none = !open.some((p) => selected.includes(p.id));

  const box = (p: Named) => (
    <li key={p.id}>
      <label className="flex min-h-11 items-center gap-3 text-base">
        <Checkbox
          checked={selected.includes(p.id)}
          disabled={disabled}
          onCheckedChange={() => onChange(toggleId(selected, p.id))}
        />
        <span className="min-w-0 truncate">{p.name}</span>
      </label>
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      {family && people.length > 0 && (
        <fieldset disabled={disabled} className="min-w-0">
          <legend className="font-semibold">People in {familyLabel(family.name)}</legend>
          {open.length > 1 && (
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                variant={all ? "default" : "outline"}
                aria-pressed={all}
                onClick={() => onChange(shareWithAll(selected, people))}
                className="h-11 md:pointer-fine:h-8"
              >
                Everyone
              </Button>
              <Button
                type="button"
                variant={none ? "default" : "outline"}
                aria-pressed={none}
                onClick={() => onChange(shareWithNobody(selected, people))}
                className="h-11 md:pointer-fine:h-8"
              >
                Nobody
              </Button>
            </div>
          )}
          <ul className="mt-1">
            {people.map((p) =>
              p.sees === null ? (
                box(p)
              ) : (
                <li key={p.id} className="flex min-h-11 items-center gap-3 text-base">
                  <Check className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 truncate">{p.name}</span>
                  <span className="ml-auto shrink-0 text-sm text-muted-foreground">{BECAUSE[p.sees]}</span>
                </li>
              ),
            )}
          </ul>
        </fieldset>
      )}
      {outside.length > 0 && (
        <fieldset disabled={disabled} className="min-w-0">
          <legend className="font-semibold">Also shared with</legend>
          <p className="text-sm text-muted-foreground">
            Not in this family. Once taken off, they cannot be added again here.
          </p>
          <ul>{outside.map(box)}</ul>
        </fieldset>
      )}
      {family && !family.selfRun && (
        <p className="text-sm text-muted-foreground">The people who run the site can see it too.</p>
      )}
    </div>
  );
}
