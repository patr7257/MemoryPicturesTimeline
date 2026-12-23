// Photos waiting in Unsorted (uploaded with "Sort later", no vacation yet).
// A super admin sees every one except those of families that run themselves,
// anyone else only their own uploads
// (canSeeUnsortedPhoto). Oldest shot first, so album pages keep their order.
import "server-only";

import { and, asc, count, eq, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { members, people, photos } from "@/db/schema";
import { isSuperAdmin, type Viewer } from "@/lib/access-policy";

export type UnsortedPhoto = { id: string; width: number; height: number; scannedAt: Date | null };

// The logins of people in families that run themselves.
export const selfRunUserIds = () =>
  getDb()
    .select({ id: user.id })
    .from(user)
    .innerJoin(members, sql`${members.email} = lower(${user.email})`)
    .innerJoin(people, eq(people.id, members.personId))
    .where(eq(people.selfRun, true));

function visibleUnsorted(viewer: Viewer): SQL | undefined {
  const own = eq(photos.uploaderId, viewer.userId);
  return and(
    isNull(photos.tripId),
    isSuperAdmin(viewer) ? or(own, notInArray(photos.uploaderId, selfRunUserIds())) : own,
  );
}

export async function getUnsortedPhotos(viewer: Viewer): Promise<UnsortedPhoto[]> {
  return getDb()
    .select({ id: photos.id, width: photos.width, height: photos.height, scannedAt: photos.scannedAt })
    .from(photos)
    .where(visibleUnsorted(viewer))
    .orderBy(sql`${photos.scannedAt} asc nulls last`, asc(photos.createdAt));
}

export async function countOwnUnsorted(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: count() })
    .from(photos)
    .where(and(isNull(photos.tripId), eq(photos.uploaderId, userId)));
  return Number(row?.n ?? 0);
}

export async function countUnsorted(viewer: Viewer): Promise<number> {
  const [row] = await getDb().select({ n: count() }).from(photos).where(visibleUnsorted(viewer));
  return Number(row?.n ?? 0);
}
