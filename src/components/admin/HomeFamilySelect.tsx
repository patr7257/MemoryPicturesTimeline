"use client";

import { useState, useTransition } from "react";
import { toast } from "@/lib/toast";

import { setTripHomeFamily } from "@/actions/admin";
import { PickSheet } from "@/components/filter/PickSheet";

// Picks the home family of a vacation that has none yet.
export function HomeFamilySelect({
  tripId,
  tripTitle,
  families,
}: {
  tripId: string;
  tripTitle: string;
  families: { id: string; name: string }[];
}) {
  const [error, setError] = useState<string | null>(null);
  // Empty until one is picked, and again when the server refuses it.
  const [picked, setPicked] = useState("");
  const [pending, start] = useTransition();

  function pick(familyId: string) {
    setPicked(familyId);
    setError(null);
    start(async () => {
      const res = await setTripHomeFamily(tripId, familyId);
      if (!res.ok) {
        setError(res.error);
        setPicked("");
        toast.error(res.error);
      } else {
        toast.success(`${tripTitle} placed`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <PickSheet
        title="Home family"
        name={`Home family for ${tripTitle}`}
        label={families.find((f) => f.id === picked)?.name ?? "Pick a family"}
        options={families.map((f) => ({ id: f.id, label: f.name }))}
        value={[picked]}
        disabled={pending || families.length === 0}
        onPick={([id]) => pick(id)}
        className="min-w-40"
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
