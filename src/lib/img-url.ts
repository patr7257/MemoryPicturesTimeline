// Client-and-server-safe URL builder for photos: the authenticated image proxy,
// or for the example's photos the static files in public/demo-photos.
// Same-origin relative URLs work everywhere in this app (no basePath).
import { isDemoId } from "./demo/ids";

export type ImgSize = 400 | 1200 | "orig";

// The address of one photo at one size. The example keeps no originals.
export function imgUrl(photoId: string, size: ImgSize): string {
  if (isDemoId(photoId)) return `/demo-photos/${photoId}-${size === "orig" ? 1200 : size}.webp`;
  return `/api/img/${photoId}/${size}`;
}
