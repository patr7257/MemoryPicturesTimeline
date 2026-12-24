"use client";

// Toggle chips for tagging people on a vacation. Controlled: the parent owns
// the selected ids. New people are added on the family's page or under
// Admin with their families, so there is no inline "add a person" here.
//
// With `families` only their people are offered (the active family, see
// src/lib/active-family.ts); someone already tagged from outside it is listed
// apart and can only be taken off.
import { Check } from "lucide-react";

import { toggleId } from "@/lib/vacations-view";
import type { PersonRef } from "@/lib/queries";
import { groupState, toggleFamily } from "@/lib/share-rules";
import { cn } from "@/lib/utils";

export type PickerFamily = { id: string; name: string; memberIds: readonly string[]; selfRun?: boolean };

export type PeoplePickerProps = {
  people: PersonRef[];
  value: string[];
  onChange: (personIds: string[]) => void;
  disabled?: boolean;
  // Whose people can be tagged. Omit for everyone in `people`.
  families?: PickerFamily[];
  // Already tagged people outside the viewer's families: shown under "Also on
  // this vacation", removable, never a way to add someone new.
  alsoOnIds?: string[];
};

export const VISIBILITY_NOTE =
  "Only the people you tag here, anyone it is shared with, you, and the admins can see this vacation.";
// In a family that runs itself nobody else can: not its admins, not a super admin.
const SELF_RUN_NOTE = "Only the people you tag here, anyone it is shared with, and you can see this vacation.";
// A vacation always keeps at least one person: the forms disable saving
// while nobody is ticked, and this line says why.
export const PICK_SOMEONE_HINT = "Pick at least one person";

function PickSomeone({ value }: { value: string[] }) {
  if (value.length > 0) return null;
  return <p className="text-sm text-muted-foreground">{PICK_SOMEONE_HINT}</p>;
}

const CHIP =
  "inline-flex min-h-11 items-center gap-1.5 border px-4 text-sm transition-colors disabled:opacity-50 md:pointer-fine:min-h-8 md:pointer-fine:px-3";
const CHIP_ON = "border-primary bg-primary text-primary-foreground";
const CHIP_OFF = "border-border bg-card text-muted-foreground hover:text-foreground";

function NameChip({
  person,
  on,
  disabled,
  onToggle,
}: {
  person: PersonRef;
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onToggle}
      className={cn(CHIP, on ? CHIP_ON : CHIP_OFF)}
    >
      {on && <Check className="size-3.5" aria-hidden />}
      {person.name}
    </button>
  );
}

export function PeoplePicker({ people, value, onChange, disabled = false, families, alsoOnIds = [] }: PeoplePickerProps) {
  const note = families && families.length > 0 && families.every((f) => f.selfRun) ? SELF_RUN_NOTE : VISIBILITY_NOTE;
  const members = families && new Set(families.flatMap((f) => f.memberIds));
  const offered = members ? people.filter((p) => members.has(p.id)) : people;
  const also = people.filter((p) => alsoOnIds.includes(p.id) && !offered.includes(p));
  const ids = offered.map((p) => p.id);
  const all = groupState(ids, value) === "all";
  const chip = (p: PersonRef) => (
    <li key={p.id}>
      <NameChip person={p} on={value.includes(p.id)} disabled={disabled} onToggle={() => onChange(toggleId(value, p.id))} />
    </li>
  );

  return (
    <div className="flex flex-col gap-3">
      {offered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No people to tag yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label="People">
          {offered.map(chip)}
          {offered.length > 2 && (
            <li>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(toggleFamily(value, ids))}
                className="inline-flex min-h-11 items-center px-3 text-sm font-semibold underline underline-offset-4 disabled:opacity-50 md:pointer-fine:min-h-8"
              >
                {all ? "Nobody" : "Everyone"}
              </button>
            </li>
          )}
        </ul>
      )}
      {also.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">Also on this vacation</span>
          <ul aria-label="Also on this vacation" className="flex flex-wrap gap-2">
            {also.map(chip)}
          </ul>
        </div>
      )}
      <PickSomeone value={value} />
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
