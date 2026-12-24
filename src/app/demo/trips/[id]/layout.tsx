import { notFound } from "next/navigation";

import { TripHeader } from "@/components/trip/TripHeader";
import { TripTabs } from "@/components/trip/TripTabs";
import { demoAllTripIds, demoTrip } from "@/lib/demo/views";

// Only the example's own vacations exist here; any other id is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return demoAllTripIds().map((id) => ({ id }));
}

export default async function DemoTripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const data = demoTrip((await params).id);
  if (!data) notFound();
  return (
    <main className="mx-auto max-w-5xl px-4 pb-8 sm:px-6 md:pb-24">
      <TripHeader trip={data.trip} people={data.people} photoCount={data.photos.length} />
      <TripTabs tripId={data.trip.id} canManage />
      <div className="pt-6">{children}</div>
    </main>
  );
}
