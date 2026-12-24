import type { Metadata } from "next";
import { Suspense } from "react";

import { ScreenLoading } from "@/components/demo/ScreenLoading";
import { VacationsScreen } from "@/components/demo/VacationsScreen";

export const metadata: Metadata = { title: "Vacations" };

export default function DemoVacationsPage() {
  return (
    <Suspense fallback={<ScreenLoading title="Vacations" />}>
      <VacationsScreen />
    </Suspense>
  );
}
