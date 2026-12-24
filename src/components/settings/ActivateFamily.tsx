"use client";

import { startTransition, useEffect, useRef } from "react";

import { setActiveFamily } from "@/actions/active-family";
import { toast } from "@/lib/toast";

// On a family's page: opening it makes that family the active one, so the
// address and the rest of the app never disagree. An effect, because a link that
// is only prefetched must change nothing.
export function ActivateFamily({ id, name, activeId }: { id: string; name: string; activeId: string | null }) {
  const asked = useRef(false);
  useEffect(() => {
    if (id === activeId) {
      asked.current = false;
      return;
    }
    if (asked.current) return;
    asked.current = true;
    startTransition(async () => {
      const res = await setActiveFamily(id).catch(() => null);
      if (res?.ok) toast.success(`Now showing ${name}`);
      else toast.error(res?.error ?? "Could not switch family. Try again.");
    });
  }, [id, name, activeId]);
  return null;
}
