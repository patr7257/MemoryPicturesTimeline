import { castViewer, getCastSlides } from "@/lib/cast/queries";
import { castJson, parseSlideshowQuery } from "@/lib/cast/request";

export async function GET(req: Request): Promise<Response> {
  const caster = await castViewer(req);
  if (!caster) return castJson({ error: "Unauthorized" }, 401);
  const query = parseSlideshowQuery(new URL(req.url).searchParams);
  if (!query) return castJson({ error: "Bad request" }, 400);
  const show = await getCastSlides(caster.viewer, query);
  return show ? castJson(show) : castJson({ error: "Not found" }, 404);
}
