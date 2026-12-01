// Where a finished upload goes and what it keeps. A "Sort later" upload (phone
// shots of old album pages) lands in Unsorted with no vacation: its GPS and
// date are where and when the page was photographed, not the memory, so they
// are dropped. The phone's clock is kept as scannedAt, only to keep the pages
// in the order they were shot. Pure; tested in upload-target.test.ts.

export type UploadTarget = { kind: "trip"; tripId: string } | { kind: "unsorted" };

export function parseUploadTarget(body: { tripId?: unknown; sortLater?: unknown }): UploadTarget | null {
  if (body.sortLater === true) return { kind: "unsorted" };
  if (typeof body.tripId === "string" && body.tripId !== "") return { kind: "trip", tripId: body.tripId };
  return null;
}

export type ClientMeta = {
  takenAt?: string | null;
  // The file's own time, for a photo without an EXIF date.
  fileTime?: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type StoredMeta = {
  takenAt: Date | null;
  scannedAt: Date | null;
  lat: number | null | undefined;
  lng: number | null | undefined;
};

function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function storedMeta(target: UploadTarget, meta: ClientMeta): StoredMeta {
  if (target.kind === "unsorted") {
    return {
      takenAt: null,
      scannedAt: toDate(meta.takenAt) ?? toDate(meta.fileTime),
      lat: null,
      lng: null,
    };
  }
  return { takenAt: toDate(meta.takenAt), scannedAt: null, lat: meta.lat, lng: meta.lng };
}
