// Server-only. Whose colours a person's own must differ from.
import "server-only";

import { asc, eq, inArray, or } from "drizzle-orm";

import type { getDb } from "@/db";
import { families, familyPeople, people } from "@/db/schema";

type Reader = Pick<ReturnType<typeof getDb>, "select">;

const familyIdsOf = (db: Reader, personId: string) =>
  db.select({ id: familyPeople.familyId }).from(familyPeople).where(eq(familyPeople.personId, personId));

// The person and everyone they share a family with.
export function colorsNear(db: Reader, personId: string): Promise<{ id: string; color: string | null }[]> {
  const near = db
    .select({ id: familyPeople.personId })
    .from(familyPeople)
    .where(inArray(familyPeople.familyId, familyIdsOf(db, personId)));
  return db
    .select({ id: people.id, color: people.color })
    .from(people)
    .where(or(eq(people.id, personId), inArray(people.id, near)));
}

// Whether someone in the person's families has the colour. Locks those families
// first, so two of them cannot take one colour at the same moment.
export async function colorTaken(tx: Reader, personId: string, color: string): Promise<boolean> {
  await tx
    .select({ id: families.id })
    .from(families)
    .where(inArray(families.id, familyIdsOf(tx, personId)))
    .orderBy(asc(families.id))
    .for("update");
  return (await colorsNear(tx, personId)).some((p) => p.id !== personId && p.color === color);
}
