"use client";

// Who will see a vacation that is not saved yet: everyone in its home family,
// unless "Change" is used. Sits inside the form, so there is no dialog on top of
// a dialog.
import { useId, useState } from "react";

import { ShareList } from "@/components/trip/ShareList";
import { familyLabel } from "@/lib/family-label";
import type { PersonRef } from "@/lib/queries";
import { seenBy, sharePeople, shareWithAll } from "@/lib/share-rules";
import type { PickerFamily } from "./PeoplePicker";

// What was picked for the home family. After a switch of family it starts over
// with everyone: the people of the other one could not be saved.
export function useNewSharing(familyId: string): [string[] | null, (personIds: string[]) => void] {
  const [picked, setPicked] = useState<{ familyId: string; personIds: string[] } | null>(null);
  return [
    picked?.familyId === familyId ? picked.personIds : null,
    (personIds) => setPicked({ familyId, personIds }),
  ];
}

export function NewVacationSharing({
  family,
  people,
  tagged,
  viewerPersonId,
  value,
  onChange,
  disabled,
}: {
  // The home family of the new vacation.
  family: PickerFamily | undefined;
  people: PersonRef[];
  tagged: string[];
  viewerPersonId: string | null;
  // Null: everyone in the family, also as the server knows it (createTrip).
  value: string[] | null;
  onChange: (personIds: string[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (!family) return null;

  const rows = sharePeople(
    people.filter((p) => family.memberIds.includes(p.id)),
    { selfId: viewerPersonId, tagged, creatorId: viewerPersonId },
  );
  const selected = value ?? shareWithAll([], rows);
  const line =
    value === null
      ? `Shared with everyone in ${familyLabel(family.name)}`
      : seenBy(new Set([...tagged, ...value, ...(viewerPersonId ? [viewerPersonId] : [])]), family);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs leading-none">Who can see it</span>
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
        {line}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          disabled={disabled}
          onClick={() => setOpen(!open)}
          className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4 disabled:opacity-50 md:pointer-fine:min-h-8"
        >
          {open ? "Done" : "Change"}
          <span className="sr-only"> who can see it</span>
        </button>
      </p>
      <div id={listId} hidden={!open} className="border border-border p-3">
        <ShareList family={family} people={rows} selected={selected} onChange={onChange} disabled={disabled} />
      </div>
    </div>
  );
}
