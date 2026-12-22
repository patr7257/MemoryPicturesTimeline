import type { CastSlideshowResponse } from "@/lib/cast/protocol";
import { castViewer, getCastSlides } from "@/lib/cast/queries";
import { castJson, parseSlideshowQuery } from "@/lib/cast/request";

export async function GET(req: Request): Promise<Response> {
  const caster = await castViewer(req);
  if (!caster) return castJson({ error: "Unauthorized" }, 401);
  const query = parseSlideshowQuery(new URL(req.url).searchParams);
  if (!query) return castJson({ error: "Bad request" }, 400);
  const slides = await getCastSlides(caster.viewer, query);
  return slides
    ? castJson({ slides } satisfies CastSlideshowResponse)
    : castJson({ error: "Not found" }, 404);
}
