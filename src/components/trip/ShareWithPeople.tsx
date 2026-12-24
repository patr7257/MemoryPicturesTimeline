"use client";

// "Share with people": a button that opens a checkbox list of the people the
// viewer may share this vacation with, current shares ticked. The server
// decides who may be picked; this list is only a convenience.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "@/lib/toast";

import { setTripShares } from "@/actions/trips";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ResponsiveDialog } from "@/components/vacations/ResponsiveDialog";
import { reportXp } from "@/lib/passport/report";
import { toggleId } from "@/lib/vacations-view";

type Person = { id: string; name: string };

export function ShareWithPeople({
  tripId,
  people,
  sharedIds,
}: {
  tripId: string;
  people: Person[];
  sharedIds: string[];
}) {
  const [open, setOpen] = useState(false);
  const count = sharedIds.length;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="min-h-11 sm:min-h-8"
      >
        <Share2 data-icon="inline-start" />
        Share with people
        {count > 0 && <span className="text-muted-foreground">({count})</span>}
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title="Share with people"
        description="They can see this vacation, its photos and notes. Sharing does not tag them."
      >
        {/* keyed by the saved set so reopening starts from the current shares */}
        {open && (
          <ShareBody
            key={sharedIds.join(",")}
            tripId={tripId}
            people={people}
            sharedIds={sharedIds}
            onDone={() => setOpen(false)}
          />
        )}
      </ResponsiveDialog>
    </>
  );
}

function ShareBody({
  tripId,
  people,
  sharedIds,
  onDone,
}: {
  tripId: string;
  people: Person[];
  sharedIds: string[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(sharedIds);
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
      <fieldset disabled={busy} className="min-w-0">
        <legend className="sr-only">People to share with</legend>
        <ul>
          {people.map((p) => (
            <li key={p.id}>
              <label className="flex min-h-11 items-center gap-3 text-base">
                <Checkbox
                  checked={selected.includes(p.id)}
                  disabled={busy}
                  onCheckedChange={() => setSelected(toggleId(selected, p.id))}
                />
                <span className="min-w-0 truncate">{p.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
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
