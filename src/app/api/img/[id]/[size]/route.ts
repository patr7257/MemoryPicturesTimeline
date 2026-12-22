import { findVisiblePhoto, getViewerOrNull } from "@/lib/access";
import { photoImageResponse } from "@/lib/image-response";
import { r2Configured } from "@/lib/r2";

// Authenticated image proxy, limited to photos of trips the viewer may see
// (an invisible photo answers 404, same as a missing one): stable URLs so the browser cache works (private,
// immutable), no presigned-URL expiry mid-scroll, no bucket hostname leak.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; size: string }> },
): Promise<Response> {
  const viewer = await getViewerOrNull();
  if (!viewer) return new Response("Unauthorized", { status: 401 });
  if (!r2Configured()) return new Response("Storage not configured", { status: 503 });

  const { id, size } = await params;
  if (size !== "400" && size !== "1200" && size !== "orig") {
    return new Response("Bad size", { status: 400 });
  }

  const found = await findVisiblePhoto(viewer, id);
  if (!found) return new Response("Not found", { status: 404 });
  return photoImageResponse(found.photo, size);
}
