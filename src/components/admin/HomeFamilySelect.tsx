"use client";

import { useState, useTransition } from "react";
import { toast } from "@/lib/toast";

import { setTripHomeFamily } from "@/actions/admin";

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
  // Changing the key remounts the select, which puts it back on its empty option.
  const [resetKey, setResetKey] = useState(0);
  const [pending, start] = useTransition();

  function pick(familyId: string) {
    if (!familyId) return;
    setError(null);
    start(async () => {
      const res = await setTripHomeFamily(tripId, familyId);
      if (!res.ok) {
        setError(res.error);
        setResetKey((k) => k + 1);
        toast.error(res.error);
      } else {
        toast.success(`${tripTitle} placed`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        key={resetKey}
        aria-label={`Home family for ${tripTitle}`}
        defaultValue=""
        disabled={pending || families.length === 0}
        onChange={(e) => pick(e.target.value)}
        className="h-8 rounded-none border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <option value="" disabled>
          Pick a family
        </option>
        {families.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
