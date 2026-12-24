import type { Metadata } from "next";

import { SlideshowLauncher } from "@/components/slideshow/SlideshowLauncher";
import { demoSlideshow } from "@/lib/demo/views";

export const metadata: Metadata = { title: "Slideshow" };

export default async function DemoTripSlideshowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <SlideshowLauncher photos={demoSlideshow().photos.filter((p) => p.tripId === id)} scope={{ tripId: id }} />
    </div>
  );
}
