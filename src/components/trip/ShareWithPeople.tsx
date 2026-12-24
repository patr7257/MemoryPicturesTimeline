"use client";

// Who can see a vacation, in one line, with the button that opens the list. The
// server decides who may be picked; the list is only a convenience.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "@/lib/toast";

import { setTripShares } from "@/actions/trips";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog } from "@/components/vacations/ResponsiveDialog";
import { reportXp } from "@/lib/passport/report";
import type { TripSharing } from "@/lib/share-rules";
import { ShareList } from "./ShareList";

export function ShareWithPeople({
  tripId,
  sharing,
  onSaved,
}: {
  tripId: string;
  sharing: TripSharing;
  // For a page that loaded `sharing` itself; the others are refreshed.
  onSaved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Nothing to choose when everyone in the family was there.
  const canChange = sharing.outside.length > 0 || sharing.people.some((p) => p.sees === null);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {canChange && (
        <Button type="button" variant="outline" onClick={() => setOpen(true)} className="min-h-11 sm:min-h-8">
          <Share2 data-icon="inline-start" />
          Who can see it
        </Button>
      )}
      <p className="text-sm text-muted-foreground">{sharing.summary}</p>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title="Who can see it"
        description="They see the vacation with its photos and notes. It counts as their own vacation only when they were there."
      >
        {/* keyed by the saved set so reopening starts from the current shares */}
        {open && (
          <ShareBody
            key={sharing.sharedIds.join(",")}
            tripId={tripId}
            sharing={sharing}
            onSaved={onSaved}
            onDone={() => setOpen(false)}
          />
        )}
      </ResponsiveDialog>
    </div>
  );
}

function ShareBody({
  tripId,
  sharing,
  onSaved,
  onDone,
}: {
  tripId: string;
  sharing: TripSharing;
  onSaved?: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(sharing.sharedIds);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await setTripShares(tripId, selected);
      if (!res.ok) {
        // Errors stay until dismissed; the dialog stays open with the ticks.
        toast.error(res.error, { duration: Infinity, closeButton: true });
        setBusy(false);
        return;
      }
      toast.success("Sharing saved");
      if (selected.length > 0) reportXp("vacation_shared", { tripId });
      onSaved?.();
      router.refresh();
      onDone();
    } catch {
      toast.error("Could not save the sharing. Check the connection and try again.", {
        duration: Infinity,
        closeButton: true,
      });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="flex flex-col gap-5">
      <ShareList
        family={sharing.family}
        people={sharing.people}
        outside={sharing.outside}
        selected={selected}
        onChange={setSelected}
        disabled={busy}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onDone} disabled={busy} className="h-11 md:h-8">
          Cancel
        </Button>
        <Button type="submit" disabled={busy} className="h-11 md:h-8">
          {busy && <Loader2 className="animate-spin" />}
          Save
        </Button>
      </div>
    </form>
  );
}
