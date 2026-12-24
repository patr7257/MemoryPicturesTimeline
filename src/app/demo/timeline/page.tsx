import type { Metadata } from "next";
import { Suspense } from "react";

import { ScreenLoading } from "@/components/demo/ScreenLoading";
import { TimelineScreen } from "@/components/demo/TimelineScreen";

export const metadata: Metadata = { title: "Timeline" };

export default function DemoTimelinePage() {
  return (
    <Suspense fallback={<ScreenLoading title="Timeline" />}>
      <TimelineScreen />
    </Suspense>
  );
}
