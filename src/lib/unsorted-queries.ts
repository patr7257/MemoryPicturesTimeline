// Photos waiting in Unsorted (uploaded with "Sort later", no vacation yet).
// A super admin sees every one, anyone else only their own uploads
// (canSeeUnsortedPhoto). Oldest shot first, so album pages keep their order.
import "server-only";

import { and, asc, count, eq, isNull, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import { photos } from "@/db/schema";
import { isSuperAdmin, type Viewer } from "@/lib/access-policy";

export type UnsortedPhoto = { id: string; width: number; height: number; scannedAt: Date | null };

function visibleUnsorted(viewer: Viewer): SQL | undefined {
  return isSuperAdmin(viewer)
    ? isNull(photos.tripId)
    : and(isNull(photos.tripId), eq(photos.uploaderId, viewer.userId));
}

export async function getUnsortedPhotos(viewer: Viewer): Promise<UnsortedPhoto[]> {
  return getDb()
    .select({ id: photos.id, width: photos.width, height: photos.height, scannedAt: photos.scannedAt })
    .from(photos)
    .where(visibleUnsorted(viewer))
    .orderBy(sql`${photos.scannedAt} asc nulls last`, asc(photos.createdAt));
}

export async function countUnsorted(viewer: Viewer): Promise<number> {
  const [row] = await getDb().select({ n: count() }).from(photos).where(visibleUnsorted(viewer));
  return Number(row?.n ?? 0);
}
