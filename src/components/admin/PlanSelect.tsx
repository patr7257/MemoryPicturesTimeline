"use client";

import { useState, useTransition } from "react";
import { toast } from "@/lib/toast";

import { setFamilyPlan } from "@/actions/admin";
import { PickSheet } from "@/components/filter/PickSheet";
import type { PlanId } from "@/lib/plans";

// Changes a family's plan at once (a toggle-sized change, DAT-09). A warning or
// an error stays next to the row as text and is also toasted.
// options carry only ids and names: the prices stay on the server.
export function PlanSelect({
  familyId,
  familyName,
  planId,
  options,
}: {
  familyId: string;
  familyName: string;
  planId: PlanId;
  options: { id: PlanId; name: string }[];
}) {
  const [value, setValue] = useState<PlanId>(planId);
  const [note, setNote] = useState<{ kind: "warning" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  function change(next: PlanId) {
    if (next === value) return;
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
        toast.success(`${familyName} is on ${options.find((p) => p.id === next)?.name ?? next}`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <PickSheet
        title="Plan"
        name={`Plan for ${familyName}`}
        label={options.find((p) => p.id === value)?.name ?? value}
        options={options.map((p) => ({ id: p.id, label: p.name }))}
        value={[value]}
        disabled={pending}
        onPick={([id]) => change(id as PlanId)}
        className="min-w-40"
      />
      {note && (
        <p role={note.kind === "error" ? "alert" : "status"} className={note.kind === "error" ? "max-w-56 text-xs text-destructive" : "max-w-56 text-xs text-muted-foreground"}>
          {note.text}
        </p>
      )}
    </div>
  );
}
