"use client";

import { VacationsOverview } from "@/components/vacations/VacationsOverview";
import { demoPeople, demoVacations } from "@/lib/demo/views";

import { useDemoFilter } from "./use-demo-filter";

// With the buttons of someone who may edit: each of them asks for an account.
const VACATIONS = demoVacations().map((v) => ({ ...v, canManage: true }));
const PEOPLE = demoPeople();

export function VacationsScreen() {
  const { resolved } = useDemoFilter();
  return (
    <main>
      <VacationsOverview vacations={VACATIONS} people={PEOPLE} viewerPersonId={null} resolved={resolved} families={[]} />
    </main>
  );
}
