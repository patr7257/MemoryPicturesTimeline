import type { Metadata } from "next";

import { NotificationsView } from "@/components/notifications/NotificationsView";
import { getViewer } from "@/lib/access";
import { getNotifications } from "@/lib/notifications/queries";
import { PER_PAGE } from "@/lib/notifications/rules";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const viewer = await getViewer();
  const first = await getNotifications(viewer, { limit: PER_PAGE });
  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="font-hand pb-4 text-4xl leading-none sm:text-5xl">Notifications</h1>
      <NotificationsView first={first} now={Date.now()} />
    </main>
  );
}
