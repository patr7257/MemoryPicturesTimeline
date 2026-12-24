import type { Metadata } from "next";
import { Suspense } from "react";

import { demoPassports } from "@/components/demo/demo-passports";
import { PassportSwitch } from "@/components/demo/PassportSwitch";
import { ScreenLoading } from "@/components/demo/ScreenLoading";
import { DEMO_NOTES, DEMO_PEOPLE, DEMO_PHOTOS, DEMO_TRIPS } from "@/lib/demo/data";
import { demoCountryMarks, demoFamily } from "@/lib/demo/views";
import { designOf, regionOf } from "@/lib/passport/stamp-source";

export const metadata: Metadata = { title: "Passport" };

export default function DemoPassportPage() {
  const views = demoPassports({
    family: demoFamily().name,
    people: DEMO_PEOPLE,
    trips: DEMO_TRIPS,
    photos: DEMO_PHOTOS,
    notes: DEMO_NOTES,
    marksOf: demoCountryMarks,
    designOf,
    regionOf,
  });
  return (
    <Suspense fallback={<ScreenLoading />}>
      <PassportSwitch views={views} />
    </Suspense>
  );
}
