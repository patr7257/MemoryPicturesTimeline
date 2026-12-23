import { eq } from "drizzle-orm";

import { PasskeyPrompt } from "@/components/auth/PasskeyPrompt";
import { getDb } from "@/db";
import { passkey } from "@/db/auth-schema";
import { CastBar, CastBarSpacer } from "@/components/cast/CastBar";
import { CastProvider } from "@/components/cast/CastProvider";
import { getViewer } from "@/lib/access";
import { isSuperAdmin } from "@/lib/access-policy";
import { CAST_OPEN_TO_EVERYONE } from "@/lib/cast/protocol";
import { AppNav } from "@/components/site/AppNav";
import { UpdateBanner } from "@/components/site/UpdateBanner";

// Every signed-in page lives under this layout, so the navigation is always
// there. getViewer() redirects to /login without a session.
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const viewer = await getViewer();
  const [oneKey] = await getDb()
    .select({ id: passkey.id })
    .from(passkey)
    .where(eq(passkey.userId, viewer.userId))
    .limit(1);
  return (
    <CastProvider allowed={CAST_OPEN_TO_EVERYONE || isSuperAdmin(viewer)}>
      <AppNav viewer={{ name: viewer.name, email: viewer.email, role: viewer.role }} />
      <CastBar />
      {/* Phones: clear the fixed 4rem tab bar plus the iPhone home indicator. */}
      <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
        <CastBarSpacer />
      </div>
      <UpdateBanner />
      <PasskeyPrompt userId={viewer.userId} hasPasskeys={oneKey !== undefined} />
    </CastProvider>
  );
}
