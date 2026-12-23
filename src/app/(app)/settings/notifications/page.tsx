import type { Metadata } from "next";
import { PushSettings } from "@/components/push/PushSettings";
import { SettingsPage } from "@/components/settings/parts";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationSettingsPage() {
  await requireSession();
  return (
    <SettingsPage title="Notifications">
      <PushSettings />
    </SettingsPage>
  );
}
