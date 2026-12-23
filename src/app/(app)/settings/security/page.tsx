import type { Metadata } from "next";
import { PasskeyManager } from "@/components/auth/PasskeyManager";
import { SettingsPage } from "@/components/settings/parts";
import { getViewer } from "@/lib/access";

export const metadata: Metadata = { title: "Sign-in" };

export default async function SecurityPage() {
  const viewer = await getViewer();
  return (
    <SettingsPage
      title="Sign-in and security"
      intro="There is no password. You log in with a passkey, or with a link we send to your email."
    >
      <section aria-labelledby="passkeys-heading">
        <h3 id="passkeys-heading" className="mb-3 text-lg font-bold">
          Passkeys
        </h3>
        <PasskeyManager userId={viewer.userId} />
      </section>
    </SettingsPage>
  );
}
