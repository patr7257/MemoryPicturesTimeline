"use client";

import { useTransition } from "react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";

import { setActiveFamily } from "@/actions/active-family";
import { toast } from "@/lib/toast";

// Switching family, from the avatar menu and from Settings. The action refreshes
// the page that is open; a family's own page is left for the one switched to.
export function useFamilySwitch(families: readonly { id: string; name: string }[], activeId: string | null) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const onFamilyPage = usePathname().startsWith("/family/");
  function change(id: string) {
    if (id === activeId) return;
    start(async () => {
      const res = await setActiveFamily(id).catch(() => null);
      if (res?.ok) {
        if (onFamilyPage) router.replace(`/family/${id}` as Route);
        toast.success(`Now showing ${families.find((f) => f.id === id)?.name ?? "your family"}`);
      } else toast.error(res?.error ?? "Could not switch family. Try again.");
    });
  }
  return { pending, change };
}
