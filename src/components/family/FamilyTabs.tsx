"use client";

// The three parts of a family's page for those who manage it, kept in the
// address as ?tab=. The children are the TabsContent of each.
import { useSearchParams } from "next/navigation";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FAMILY_TABS, parseFamilyTab, type FamilyTab } from "@/lib/family-admin";

// Every TabsContent in here.
export const FAMILY_PANEL = "flex flex-col gap-8 pt-4 text-sm";

// Without a request: useSearchParams follows the address.
export function openFamilyTab(tab: FamilyTab) {
  const url = new URL(window.location.href);
  if (tab === "people") url.searchParams.delete("tab");
  else url.searchParams.set("tab", tab);
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
}

export function FamilyTabs({ onChange, children }: { onChange?: () => void; children: React.ReactNode }) {
  const tab = parseFamilyTab(useSearchParams().get("tab"));
  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        openFamilyTab(next as FamilyTab);
        onChange?.();
      }}
    >
      <TabsList aria-label="My family" className="h-[3.25rem]! w-full max-w-sm pointer-fine:h-9!">
        {FAMILY_TABS.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="text-sm">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
