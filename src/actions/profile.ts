"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { people, personInitials } from "@/db/schema";
import { getViewerOrNull } from "@/lib/access";
import { fail, type ActionResult } from "@/lib/action-result";
import { colorTaken } from "@/lib/color-queries";
import { COLOR_TAKEN, planProfileSave, saveError } from "@/lib/profile";
import { getChosenInitials } from "@/lib/profile-queries";

// Your own name, initials and colour, all or nothing. The name goes on the
// login, and on the person it belongs to when their family runs itself. In the
// other families a super admin names the people.
export async function saveProfile(input: { name: string; initials: string; color: string | null }): Promise<ActionResult> {
  const viewer = await getViewerOrNull();
  if (!viewer) return fail("Log in again");
  const { personId } = viewer;
  try {
    const db = getDb();
    const [row] = personId ? await db.select({ color: people.color }).from(people).where(eq(people.id, personId)) : [];
    const plan = planProfileSave(input, {
      email: viewer.email,
      person: personId && row ? { color: row.color, initials: await getChosenInitials(personId) } : null,
    });
    if (!plan.ok) return plan;
    const { name, initials, color } = plan.change;
    const clash = await db.transaction(async (tx) => {
      if (personId && color !== undefined && (await colorTaken(tx, personId, color))) return true;
      await tx.update(user).set({ name }).where(eq(user.id, viewer.userId));
      if (!personId) return false;
      await tx
        .update(people)
        .set({ name })
        .where(and(eq(people.id, personId), eq(people.selfRun, true)));
      if (color !== undefined) await tx.update(people).set({ color }).where(eq(people.id, personId));
      if (initials === null) await tx.delete(personInitials).where(eq(personInitials.personId, personId));
      else if (initials !== undefined) {
        await tx
          .insert(personInitials)
          .values({ personId, initials })
          .onConflictDoUpdate({ target: personInitials.personId, set: { initials } });
      }
      return false;
    });
    if (clash) {
      // The form then shows which colours are taken by now.
      revalidatePath("/settings");
      return fail(COLOR_TAKEN);
    }
  } catch (err) {
    console.error("[profile] save failed", err instanceof Error ? err.name : "error");
    // Also here: the form then shows which colours are taken by now.
    revalidatePath("/settings");
    return fail(saveError(err));
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
