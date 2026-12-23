import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";

import { getDb } from "@/db";
import { members } from "@/db/schema";
import { loginAllowed } from "@/lib/access-policy";
import { mailedLinkFromVerifyUrl } from "@/lib/app-shell";
import { sendMagicLinkEmail } from "@/lib/email";
import { signupOpen } from "@/lib/signup";
import { hasPendingSignup } from "@/lib/signup-server";

// Who may receive a login mail: members invited in the app, plus the env
// lists (SUPER_ADMIN_EMAILS, and FAMILY_EMAILS as a legacy fallback). The env
// is read per call so a Dokploy env change only needs a container restart.
// pendingSignups: also someone whose sign-up waits for this very mail.
export async function mayLogIn(email: string, { pendingSignups = true } = {}): Promise<boolean> {
  const rows = await getDb().select({ email: members.email }).from(members);
  if (loginAllowed(email, rows.map((r) => r.email), process.env)) return true;
  return pendingSignups && signupOpen(process.env) && (await hasPendingSignup(email));
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(getDb(), { provider: "pg" }),
  // No passwords, ever: magic link registers/signs in, passkeys for one-tap.
  emailAndPassword: { enabled: false },
  trustedOrigins: [
    "https://vacationtimeline.com",
    // The address before the move; it redirects now (next.config.ts).
    "https://memories.patrickrobel.dk",
    "http://localhost:3000",
  ],
  plugins: [
    magicLink({
      expiresIn: 600,
      sendMagicLink: async ({ email, url }) => {
        if (!(await mayLogIn(email))) {
          // Silently drop so the UI's generic "check your email" never
          // reveals who is on the family allowlist.
          console.warn("auth: magic-link request for non-family email dropped");
          return;
        }
        await sendMagicLinkEmail(email, mailedLinkFromVerifyUrl(url));
      },
    }),
    passkey({
      rpID: process.env.PASSKEY_RP_ID ?? "localhost",
      rpName: "Vacation Timeline",
      origin: process.env.PASSKEY_ORIGIN ?? "http://localhost:3000",
    }),
  ],
});

export type Session = typeof auth.$Infer.Session;
