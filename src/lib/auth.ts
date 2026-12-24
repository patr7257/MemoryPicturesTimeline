import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP, magicLink } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";

import { getDb } from "@/db";
import { members } from "@/db/schema";
import { loginAllowed } from "@/lib/access-policy";
import { isSignupLink, mailedLinkFromVerifyUrl } from "@/lib/app-shell";
import { sendMagicLinkEmail } from "@/lib/email";
import { inviteLink } from "@/lib/invite-plugin";
import { findInvite } from "@/lib/invite-server";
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
  // The code is only ever made with a link, below. The plugin's other routes
  // would let anyone make codes, or replace the one in a mail.
  disabledPaths: [
    "/email-otp/send-verification-otp",
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/email-otp/request-password-reset",
    "/email-otp/reset-password",
    "/forget-password/email-otp",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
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
        // A sign-up is finished by its link: a code would skip making the family.
        const code = isSignupLink(url)
          ? null
          : await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });
        await sendMagicLinkEmail(email, mailedLinkFromVerifyUrl(url), code);
      },
    }),
    // The six digits under the link, for where the link cannot go: an app on an
    // iPhone home screen has its own cookies, and mail links open in Safari.
    emailOTP({
      expiresIn: 600,
      allowedAttempts: 3,
      storeOTP: "hashed",
      sendVerificationOTP: async () => {},
    }),
    // The button behind an invitation mail (src/lib/invite.ts).
    inviteLink(findInvite),
    passkey({
      rpID: process.env.PASSKEY_RP_ID ?? "localhost",
      rpName: "Vacation Timeline",
      origin: process.env.PASSKEY_ORIGIN ?? "http://localhost:3000",
    }),
  ],
});

export type Session = typeof auth.$Infer.Session;
