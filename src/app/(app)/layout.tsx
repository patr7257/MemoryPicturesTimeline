import { eq } from "drizzle-orm";

import { PasskeyPrompt } from "@/components/auth/PasskeyPrompt";
import { getDb } from "@/db";
import { passkey } from "@/db/auth-schema";
import { CastBar, CastBarSpacer } from "@/components/cast/CastBar";
import { CastProvider } from "@/components/cast/CastProvider";
import { ActivityReporter } from "@/components/push/ActivityReporter";
import { getViewer } from "@/lib/access";
import { getFamilyScope } from "@/lib/active-family-queries";
import { getLockedOffers } from "@/lib/feature-access";
import { getOwnAvatar } from "@/lib/profile-queries";
import { AppNav } from "@/components/site/AppNav";
import { UpdateBanner } from "@/components/site/UpdateBanner";
import { UpgradeProvider } from "@/components/upgrade/UpgradeProvider";

// Every signed-in page lives under this layout, so the navigation is always
// there. getViewer() redirects to /login without a session.
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const viewer = await getViewer();
  const [{ families, active }, [oneKey], avatar, locked] = await Promise.all([
    getFamilyScope(viewer),
    getDb().select({ id: passkey.id }).from(passkey).where(eq(passkey.userId, viewer.userId)).limit(1),
    getOwnAvatar(viewer),
    getLockedOffers(viewer),
  ]);
  return (
    <UpgradeProvider locked={locked}>
    <CastProvider>
      <AppNav
        viewer={{ name: viewer.name, email: viewer.email, role: viewer.role, ...avatar }}
        families={families.map(({ id, name }) => ({ id, name }))}
        activeFamilyId={active?.id ?? null}
      />
      <CastBar />
      {/* Phones: clear the fixed 4rem tab bar plus the iPhone home indicator. */}
      <div data-app className="pr-[env(safe-area-inset-right)] pb-[calc(4rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] md:pb-[env(safe-area-inset-bottom)]">
        {children}
        <CastBarSpacer />
      </div>
      <UpdateBanner />
      <ActivityReporter />
      <PasskeyPrompt userId={viewer.userId} hasPasskeys={oneKey !== undefined} />
    </CastProvider>
    </UpgradeProvider>
  );
}
