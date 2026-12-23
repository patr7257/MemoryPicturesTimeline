// Saving an original photo. An ordinary browser downloads a link. The iPhone
// app and an installed iPhone web app have no downloads and no way back: there
// the same link would replace the app with the bare image, so the file goes to
// the share sheet instead.
import { isAppShell } from "./app-shell";

// `standalone` on navigator exists only on iPhone and iPad.
export function savesThroughShareSheet(
  win: Parameters<typeof isAppShell>[0],
  nav: { standalone?: boolean },
): boolean {
  return isAppShell(win) || nav.standalone === true;
}

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

// takenAt holds the wall clock as UTC parts (src/lib/trip-view.ts).
export function photoFileName(takenAt: Date | null, type: string): string {
  const day = takenAt ? `-${takenAt.toISOString().slice(0, 10)}` : "";
  return `vacation-photo${day}.${EXTENSIONS[type] ?? "jpg"}`;
}

// The share sheet opens only shortly after a tap, and a large photo can take
// longer than that to fetch: "retry" asks for a second tap.
export function shareFailure(err: unknown): "cancelled" | "retry" | "failed" {
  const name = typeof err === "object" && err !== null ? (err as { name?: unknown }).name : undefined;
  if (name === "AbortError") return "cancelled";
  return name === "NotAllowedError" ? "retry" : "failed";
}
