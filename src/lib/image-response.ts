// Streams one stored copy of a photo from the private bucket. Shared by the
// image proxy (/api/img) and the TV's images (/api/cast/img); the caller has
// already checked that the viewer may see the photo.
import { GetObjectCommand } from "@aws-sdk/client-s3";

import { getR2, r2Bucket } from "./r2";

export async function photoImageResponse(
  photo: { r2KeyOriginal: string; r2Key1200: string; r2Key400: string },
  size: "400" | "1200" | "orig",
  // For the TV: replaces the long private caching, also on errors, and answers
  // 503 when storage fails, because the TV skips a photo on 404 and retries else.
  tvCacheControl?: string,
): Promise<Response> {
  const key =
    size === "orig"
      ? photo.r2KeyOriginal
      : size === "1200"
        ? photo.r2Key1200
        : photo.r2Key400;

  try {
    const obj = await getR2().send(
      new GetObjectCommand({ Bucket: r2Bucket(), Key: key }),
    );
    const headers = new Headers({
      "Content-Type":
        size === "orig" ? (obj.ContentType ?? "image/jpeg") : "image/webp",
      "Cache-Control": tvCacheControl ?? "private, max-age=31536000, immutable",
    });
    if (obj.ContentLength) headers.set("Content-Length", String(obj.ContentLength));
    if (size === "orig") {
      const filename = key.split("/").pop() ?? "photo.jpg";
      headers.set("Content-Disposition", `inline; filename="${filename}"`);
    }
    return new Response(obj.Body!.transformToWebStream(), { headers });
  } catch (error) {
    const missing = error instanceof Error && error.name === "NoSuchKey";
    if (tvCacheControl && !missing) {
      return new Response("Storage unavailable", {
        status: 503,
        headers: { "Cache-Control": tvCacheControl },
      });
    }
    return new Response("Not found in storage", {
      status: 404,
      headers: tvCacheControl ? { "Cache-Control": tvCacheControl } : undefined,
    });
  }
}
