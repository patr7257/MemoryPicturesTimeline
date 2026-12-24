import type { Metadata } from "next";
import { Suspense } from "react";

import { ScreenLoading } from "@/components/demo/ScreenLoading";
import { CountriesScreen } from "@/components/demo/CountriesScreen";

export const metadata: Metadata = { title: "Countries" };

export default function DemoCountriesPage() {
  return (
    <Suspense fallback={<ScreenLoading title="Countries" />}>
      <CountriesScreen />
    </Suspense>
  );
}
