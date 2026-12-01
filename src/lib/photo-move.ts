// Moving photos to another vacation (or out of Unsorted into one). Pure: the
// server action looks the rows up through the access layer and writes what
// this plan says. Tested in photo-move.test.ts.
import { canManagePhoto, type Viewer } from "./access-policy";

export const MOVE_MAX = 500;

export type MoveSource = {
  id: string;
  tripId: string | null;
  uploaderId: string;
  locationInferred: boolean;
};

export type MovePlan =
  | {
      ok: true;
      // Photos that change vacation (already there: left out).
      photoIds: string[];
      // Their location was borrowed from a photo of the old vacation: drop it.
      clearLocation: string[];
      // Vacations they leave, to drop a cover that pointed at one of them.
      fromTripIds: string[];
    }
  | { ok: false; error: string };

// `found` holds one entry per requested id: null when the viewer cannot see it.
export function planPhotoMove(
  v: Viewer,
  found: readonly (MoveSource | null)[],
  target: { id: string } | null,
): MovePlan {
  if (found.length === 0) return { ok: false, error: "Pick at least one photo" };
  if (found.length > MOVE_MAX) return { ok: false, error: `Move at most ${MOVE_MAX} photos at a time` };
  if (!target) return { ok: false, error: "Vacation not found" };
  const photos: MoveSource[] = [];
  for (const p of found) {
    if (!p) return { ok: false, error: "Photo not found" };
    if (!canManagePhoto(v, p)) {
      return { ok: false, error: "Only the uploader or a super admin can move this photo" };
    }
    photos.push(p);
  }
  const moving = photos.filter((p) => p.tripId !== target.id);
  return {
    ok: true,
    photoIds: moving.map((p) => p.id),
    clearLocation: moving.filter((p) => p.locationInferred).map((p) => p.id),
    fromTripIds: Array.from(
      new Set(moving.map((p) => p.tripId).filter((id): id is string => id !== null)),
    ),
  };
}

// Photo rows that belong to a vacation (Unsorted ones left out), typed so.
export function inVacation<T extends { tripId: string | null }>(rows: readonly T[]): (T & { tripId: string })[] {
  return rows.filter((r): r is T & { tripId: string } => r.tripId !== null);
}
