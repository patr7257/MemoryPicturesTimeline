import { castViewer, getCastPhoto } from "@/lib/cast/queries";
import { castJson } from "@/lib/cast/request";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const caster = await castViewer(req);
  if (!caster) return castJson({ error: "Unauthorized" }, 401);
  const found = await getCastPhoto(caster.viewer, (await params).id);
  return found ? castJson(found) : castJson({ error: "Not found" }, 404);
}
