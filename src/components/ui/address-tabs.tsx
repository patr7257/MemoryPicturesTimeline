"use client";

// Tabs kept in the address as ?tab=. The first one is the bare address. The
// children are the TabsContent of each.
import { useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";

import { Tabs, TabsList, TabsTrigger } from "./tabs";

export type AddressTab = {
  id: string;
  label: string;
  // What is active in there, shown whether the tab is open or not.
  badge?: string;
};

// Without a request: useSearchParams follows the address.
export function openAddressTab(id: string, first: string) {
  const url = new URL(window.location.href);
  if (id === first) url.searchParams.delete("tab");
  else url.searchParams.set("tab", id);
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
}

export function AddressTabs({
  label,
  tabs,
  onChange,
  children,
}: {
  label: string;
  tabs: readonly AddressTab[];
  onChange?: () => void;
  children: React.ReactNode;
}) {
  const asked = useSearchParams().get("tab");
  const first = tabs[0].id;
  const badges = tabs.some((t) => t.badge);
  return (
    <Tabs
      value={tabs.find((t) => t.id === asked)?.id ?? first}
      onValueChange={(next) => {
        openAddressTab(String(next), first);
        onChange?.();
      }}
    >
      <TabsList aria-label={label} className={cn("w-full", badges ? "h-auto! max-w-xl" : "h-[3.25rem]! max-w-sm pointer-fine:h-9!")}>
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className={cn("text-sm", t.badge && "min-h-11 flex-col gap-1 py-2 sm:flex-row sm:gap-2")}>
            {t.label}
            {t.badge && (
              <span className="bg-primary px-1.5 py-0.5 text-xs leading-none font-bold text-primary-foreground">
                <span className="sr-only">, active now: </span>
                {t.badge}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
