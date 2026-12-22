import { castViewer, findCastPhoto } from "@/lib/cast/queries";
import { castJson, parseImageSize } from "@/lib/cast/request";
import { photoImageResponse } from "@/lib/image-response";
import { r2Configured } from "@/lib/r2";

// The image proxy for the TV: a pass instead of a session, no originals and no
// unsorted photos. Nothing may keep a copy: the pass can end at any time.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; size: string }> },
): Promise<Response> {
  const caster = await castViewer(req);
  if (!caster) return castJson({ error: "Unauthorized" }, 401);
  if (!r2Configured()) return castJson({ error: "Storage not configured" }, 503);
  const { id, size: rawSize } = await params;
  const size = parseImageSize(rawSize);
  if (!size) return castJson({ error: "Bad size" }, 400);
  const found = await findCastPhoto(caster.viewer, id);
  if (!found) return castJson({ error: "Not found" }, 404);
  return photoImageResponse(found.photo, size, "private, no-store");
}
