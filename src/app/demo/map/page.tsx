import type { Metadata } from "next";
import { Suspense } from "react";

import { ScreenLoading } from "@/components/demo/ScreenLoading";
import { MapScreen } from "@/components/demo/MapScreen";

export const metadata: Metadata = { title: "Map" };

export default function DemoMapPage() {
  return (
    <Suspense fallback={<ScreenLoading title="Map" />}>
      <MapScreen />
    </Suspense>
  );
}
