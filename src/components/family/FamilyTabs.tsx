"use client";

// The three parts of a family's page for those who manage it, kept in the
// address as ?tab=. The children are the TabsContent of each.
import { AddressTabs, openAddressTab } from "@/components/ui/address-tabs";
import { FAMILY_TABS, type FamilyTab } from "@/lib/family-admin";

// Every TabsContent in here.
export const FAMILY_PANEL = "flex flex-col gap-8 pt-4 text-sm";

export const openFamilyTab = (tab: FamilyTab) => openAddressTab(tab, FAMILY_TABS[0].id);

export function FamilyTabs({ onChange, children }: { onChange?: () => void; children: React.ReactNode }) {
  return (
    <AddressTabs label="My family" tabs={FAMILY_TABS} onChange={onChange}>
      {children}
    </AddressTabs>
  );
}
