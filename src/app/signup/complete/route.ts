import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { completeSignup } from "@/lib/signup-server";

// Where the sign-up mail lands once the link has signed the person in. Opening
// it again is harmless: the request is gone and the family exists.
export async function GET(req: Request): Promise<Response> {
  const session = await getSession();
  if (!session) redirect(new URL(req.url).searchParams.has("error") ? "/login?error=link" : "/login");
  const result = await completeSignup(session.user);
  redirect(result === "created" ? "/family" : "/timeline");
}
