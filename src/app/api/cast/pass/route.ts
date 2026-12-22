import { getViewerOrNull } from "@/lib/access";
import { signPass } from "@/lib/cast/pass";
import type { CastPassResponse } from "@/lib/cast/protocol";
import { castSecret } from "@/lib/cast/queries";
import { castJson } from "@/lib/cast/request";

// The phone's own session only: a pass is not a session, so it can never
// renew itself.
export async function POST(): Promise<Response> {
  const viewer = await getViewerOrNull();
  if (!viewer) return castJson({ error: "Unauthorized" }, 401);
  const secret = castSecret();
  if (!secret) return castJson({ error: "Casting is not configured" }, 503);
  return castJson(signPass(viewer.userId, secret, new Date()) satisfies CastPassResponse);
}
