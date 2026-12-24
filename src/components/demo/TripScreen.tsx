"use client";

import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";

import { TripOverview } from "@/components/trip/TripOverview";

type Props = Omit<ComponentProps<typeof TripOverview>, "initialPhotoId">;

// ?photo=<id> (from the map) opens that photo at once, as in the app.
export function TripScreen(props: Props) {
  return <TripOverview {...props} initialPhotoId={useSearchParams().get("photo")} />;
}
