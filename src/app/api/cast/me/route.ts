import { viewerKey } from "@/lib/cast/pass";
import type { CastMeResponse } from "@/lib/cast/protocol";
import { castSecret, castViewer } from "@/lib/cast/queries";
import { castJson } from "@/lib/cast/request";

export async function GET(req: Request): Promise<Response> {
  const caster = await castViewer(req);
  if (!caster) return castJson({ error: "Unauthorized" }, 401);
  return castJson({
    viewerKey: viewerKey(caster.viewer.userId, castSecret()),
    expiresAt: caster.expiresAt,
  } satisfies CastMeResponse);
}
