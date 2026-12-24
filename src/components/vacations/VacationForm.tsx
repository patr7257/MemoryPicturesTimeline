"use client";

// Stand-alone "new vacation" form: fields plus Create, saved through
// createTrip with the tagged people included.
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";

import { createTrip } from "@/actions/trips";
import { draftError, emptyDraft } from "@/lib/vacations-view";
import type { PersonRef } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { initialTagged, needsSomeone } from "@/lib/share-rules";
import { useUpgrade } from "@/components/upgrade/useUpgrade";
import { NewVacationSharing, useNewSharing } from "./NewVacationSharing";
import type { PickerFamily } from "./PeoplePicker";
import { NoFamilyNote } from "./NoFamilyNote";
import { VacationFields } from "./VacationFields";

export type VacationFormProps = {
  people: PersonRef[];
  // Preselected as tagged (the viewer's own person), when they have one.
  viewerPersonId: string | null;
  // Called with the new vacation's id after it was created.
  onCreated: (tripId: string) => void;
  onCancel?: () => void;
  // The active family, or none (FamilyScope.activeOnly). It stores the vacation.
  // The picker starts from the default selection, or the viewer's own person when that is
  // empty (see initialTagged).
  families?: PickerFamily[];
  isSuperAdmin?: boolean;
};

export function VacationForm({ people, viewerPersonId, onCreated, onCancel, families, isSuperAdmin }: VacationFormProps) {
  const byFamily = families !== undefined && families.length > 0;
  const [draft, setDraft] = useState(() =>
    byFamily
      ? {
          ...emptyDraft(null),
          personIds: initialTagged(
            families ?? [],
            people.map((p) => p.id),
            viewerPersonId,
          ),
        }
      : emptyDraft(viewerPersonId),
  );
  const familyId = families?.[0]?.id ?? "";
  const [shareWith, setShareWith] = useNewSharing(familyId);
  const [busy, setBusy] = useState(false);
  const { refused, popup } = useUpgrade();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = draftError(draft);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      const res = await createTrip({
        familyId,
        title: draft.title,
        startDate: draft.startDate,
        endDate: draft.endDate || null,
        locationName: draft.locationName || null,
        description: draft.description || null,
        personIds: draft.personIds,
        shareWith,
      });
      if (!res.ok) {
        // Errors stay until dismissed; the form stays open with its values.
        if (!refused(res)) toast.error(res.error, { duration: Infinity, closeButton: true });
        setBusy(false);
        return;
      }
      toast.success("Vacation created");
      onCreated(res.id);
    } catch {
      toast.error("Could not create the vacation. Check the connection and try again.", {
        duration: Infinity,
        closeButton: true,
      });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5">
      <NoFamilyNote families={families} isSuperAdmin={isSuperAdmin} />
      <VacationFields
        value={draft}
        onChange={setDraft}
        people={people}
        disabled={busy}
        families={byFamily ? families : undefined}
      />
      <NewVacationSharing
        family={families?.[0]}
        people={people}
        tagged={draft.personIds}
        viewerPersonId={viewerPersonId}
        value={shareWith}
        onChange={setShareWith}
        disabled={busy}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={busy}
            className="h-11 md:h-8"
          >
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={busy || !familyId || needsSomeone(draft.personIds)} className="h-11 md:h-8">
          {busy && <Loader2 className="animate-spin" />}
          Create vacation
        </Button>
      </div>
      {popup}
    </form>
  );
}
