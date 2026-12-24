"use client";

import { useTransition } from "react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";

import { setActiveFamily } from "@/actions/active-family";
import { familyPage, MY_FAMILY } from "@/lib/nav";
import { toast } from "@/lib/toast";

// Switching family, from the avatar menu and on My family. The action refreshes
// the page that is open. On a family's own page the address leads instead: it
// goes to the other family's page, and that makes it active (ActivateFamily).
export function useFamilySwitch(families: readonly { id: string; name: string }[], activeId: string | null) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const onFamilyPage = usePathname().startsWith(`${MY_FAMILY}/`);
  function change(id: string) {
    if (id === activeId) return;
    if (onFamilyPage) {
      start(() => router.replace(familyPage(id) as Route));
      return;
    }
    start(async () => {
      const res = await setActiveFamily(id).catch(() => null);
      if (res?.ok) toast.success(`Now showing ${families.find((f) => f.id === id)?.name ?? "your family"}`);
      else toast.error(res?.error ?? "Could not switch family. Try again.");
    });
  }
  return { pending, change };
}
