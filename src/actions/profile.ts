"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { people } from "@/db/schema";
import { getViewerOrNull } from "@/lib/access";
import { fail, type ActionResult } from "@/lib/action-result";
import { PERSON_NAME_MAX } from "@/lib/signup";

// Your own name: on the login, and on the person it belongs to when their
// family runs itself. In the other families a super admin names the people.
export async function renameSelf(name: string): Promise<ActionResult> {
  const viewer = await getViewerOrNull();
  if (!viewer) return fail("Log in again");
  const clean = typeof name === "string" ? name.trim() : "";
  if (!clean) return fail("Enter your name");
  if (clean.length > PERSON_NAME_MAX) return fail(`Keep your name to ${PERSON_NAME_MAX} characters or fewer`);
  try {
    await getDb().transaction(async (tx) => {
      await tx.update(user).set({ name: clean }).where(eq(user.id, viewer.userId));
      if (viewer.personId) {
        await tx
          .update(people)
          .set({ name: clean })
          .where(and(eq(people.id, viewer.personId), eq(people.selfRun, true)));
      }
    });
  } catch (err) {
    console.error("[profile] rename failed", err instanceof Error ? err.name : "error");
    return fail("Something went wrong. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
