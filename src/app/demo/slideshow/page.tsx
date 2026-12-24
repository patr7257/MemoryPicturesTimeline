import type { Metadata } from "next";
import { Suspense } from "react";

import { ScreenLoading } from "@/components/demo/ScreenLoading";
import { SlideshowScreen } from "@/components/demo/SlideshowScreen";

export const metadata: Metadata = { title: "Slideshow" };

export default function DemoSlideshowPage() {
  return (
    <Suspense fallback={<ScreenLoading title="Slideshow" />}>
      <SlideshowScreen />
    </Suspense>
  );
}
