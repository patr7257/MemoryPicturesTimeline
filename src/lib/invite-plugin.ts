// The one endpoint that turns an invitation into a session: POST
// /api/auth/invite/accept. Inside Better Auth, so its session cookie, origin
// check and rate limit apply. It takes no address and no page to go to: both
// come from the invitation, never from the request.
import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint, formCsrfMiddleware, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

import { ACTIVE_FAMILY_COOKIE } from "./active-family";
import type { OpenedInvite } from "./invite";

const YEAR = 365 * 24 * 60 * 60;

export type InviteAnswer =
  | { ok: true }
  // other-account: someone else is logged in here, and did not say to switch.
  // login: the usual login has to do it.
  | { ok: false; reason: "unknown" | "removed" | "used" | "expired" | "other-account" | "login" };

export const inviteLink = (find: (token: string) => Promise<OpenedInvite>) =>
  ({
    id: "invite-link",
    endpoints: {
      acceptInvite: createAuthEndpoint(
        "/invite/accept",
        { method: "POST", requireHeaders: true, use: [formCsrfMiddleware] },
        async (ctx) => {
          const answer = (a: InviteAnswer) => ctx.json(a);
          const body = (ctx.body ?? {}) as { token?: unknown; switchAccount?: unknown };
          const invite = await find(typeof body.token === "string" ? body.token : "");
          if (invite.state !== "ready") return answer({ ok: false, reason: invite.state });

          const current = await getSessionFromCtx(ctx, { disableRefresh: true });
          const same = current?.user.email.toLowerCase() === invite.email;
          if (current && !same && body.switchAccount !== true) return answer({ ok: false, reason: "other-account" });

          const db = ctx.context.internalAdapter;
          const known = (await db.findUserByEmail(invite.email))?.user ?? null;
          // An address nobody has proved yet: the mail login knows how to clean
          // up such an account, so it goes that way.
          if (known && !known.emailVerified) return answer({ ok: false, reason: "login" });

          // From here on the link is spent, also when something below fails.
          if (!(await invite.claim())) return answer({ ok: false, reason: "used" });

          if (!same) {
            const user =
              known ?? (await db.createUser({ email: invite.email, emailVerified: true, name: invite.personName }));
            const session = user ? await db.createSession(user.id) : null;
            if (!user || !session) return answer({ ok: false, reason: "login" });
            await setSessionCookie(ctx, { session, user });
            if (current) await db.deleteSession(current.session.token);
          }
          if (invite.family) {
            ctx.setCookie(ACTIVE_FAMILY_COOKIE, invite.family.id, {
              httpOnly: true,
              sameSite: "lax",
              secure: ctx.context.authCookies.sessionToken.attributes.secure,
              path: "/",
              maxAge: YEAR,
            });
          }
          return answer({ ok: true });
        },
      ),
    },
    rateLimit: [{ pathMatcher: (path: string) => path === "/invite/accept", window: 60, max: 10 }],
  }) satisfies BetterAuthPlugin;
