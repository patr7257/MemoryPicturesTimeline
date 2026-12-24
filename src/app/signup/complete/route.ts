import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { isAppUserAgent } from "@/lib/app-shell";
import { getSession } from "@/lib/session";
import { afterSignup, PLAN_COOKIE, PLAN_COOKIE_SECONDS } from "@/lib/signup";
import { completeSignup } from "@/lib/signup-server";

// Where the sign-up mail lands once the link has signed the person in. Opening
// it again is harmless: the request is gone and the family exists.
export async function GET(req: Request): Promise<Response> {
  const session = await getSession();
  if (!session) redirect(new URL(req.url).searchParams.has("error") ? "/login?error=link" : "/login");
  const result = await completeSignup(session.user);
  const next = afterSignup(result, isAppUserAgent(req.headers.get("user-agent") ?? ""));
  if (next === "/signup/plan") {
    (await cookies()).set({
      ...PLAN_COOKIE,
      value: "1",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: PLAN_COOKIE_SECONDS,
    });
  }
  redirect(next);
}
