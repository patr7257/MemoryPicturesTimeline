import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { TripScreen } from "@/components/demo/TripScreen";
import { demoTrip } from "@/lib/demo/views";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: demoTrip((await params).id)?.trip.title ?? "Vacation" };
}

export default async function DemoTripPage({ params }: Props) {
  const data = demoTrip((await params).id);
  if (!data) notFound();
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <TripScreen
        tripId={data.trip.id}
        tripName={data.trip.title}
        startDate={data.trip.startDate}
        tripPin={data.pin}
        // With the buttons of someone who may edit: each of them asks for an account.
        photos={data.photos.map((p) => ({ ...p, canManage: true }))}
        comments={data.comments}
      />
    </Suspense>
  );
}
