"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { setFamilyPlan } from "@/actions/admin";
import { PLANS, type PlanId } from "@/lib/plans";

const OPTIONS = Object.values(PLANS);

// Changes a family's plan at once (a toggle-sized change, DAT-09). A warning or
// an error stays next to the row as text and is also toasted.
export function PlanSelect({ familyId, familyName, planId }: { familyId: string; familyName: string; planId: PlanId }) {
  const [value, setValue] = useState<PlanId>(planId);
  const [note, setNote] = useState<{ kind: "warning" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  function change(next: PlanId) {
    const previous = value;
    setValue(next);
    setNote(null);
    start(async () => {
      const res = await setFamilyPlan(familyId, next);
      if (!res.ok) {
        setValue(previous);
        setNote({ kind: "error", text: res.error });
        toast.error(res.error);
      } else if (res.warning) {
        setNote({ kind: "warning", text: res.warning });
        toast.warning(res.warning);
      } else {
        toast.success(`${familyName} is on ${PLANS[next].name}`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        aria-label={`Plan for ${familyName}`}
        value={value}
        disabled={pending}
        onChange={(e) => change(e.target.value as PlanId)}
        className="h-8 rounded-none border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        {OPTIONS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {note && (
        <p role={note.kind === "error" ? "alert" : "status"} className={note.kind === "error" ? "max-w-56 text-xs text-destructive" : "max-w-56 text-xs text-muted-foreground"}>
          {note.text}
        </p>
      )}
    </div>
  );
}
