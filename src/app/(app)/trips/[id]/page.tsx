import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TripOverview } from "@/components/trip/TripOverview";
import { getTripOverviewData } from "@/lib/photo-queries";

export const metadata: Metadata = { title: "Vacation" };

export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ photo?: string | string[] }>;
}) {
  const { id } = await params;
  // ?photo=<id> (from the map) opens that photo at once.
  const { photo } = await searchParams;
  const data = await getTripOverviewData(id);
  if (!data) notFound();

  return (
    <TripOverview
      tripId={data.trip.id}
      tripName={data.trip.title}
      startDate={data.trip.startDate}
      tripPin={data.pin}
      photos={data.photos}
      comments={data.comments}
      initialPhotoId={typeof photo === "string" ? photo : null}
    />
  );
}
