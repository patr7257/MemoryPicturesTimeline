import type { CastTripsResponse } from "@/lib/cast/protocol";
import { castViewer, getCastTrips } from "@/lib/cast/queries";
import { castJson, parseTripIds } from "@/lib/cast/request";

export async function GET(req: Request): Promise<Response> {
  const caster = await castViewer(req);
  if (!caster) return castJson({ error: "Unauthorized" }, 401);
  const ids = parseTripIds(new URL(req.url).searchParams);
  if (!ids) return castJson({ error: "Bad request" }, 400);
  return castJson({ trips: await getCastTrips(caster.viewer, ids) } satisfies CastTripsResponse);
}
