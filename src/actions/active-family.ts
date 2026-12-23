"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { getViewerOrNull } from "@/lib/access";
import { fail, type ActionResult } from "@/lib/action-result";
import { ACTIVE_FAMILY_COOKIE } from "@/lib/active-family";
import { getViewerFamilies } from "@/lib/family-queries";

const YEAR = 365 * 24 * 60 * 60;

export async function setActiveFamily(familyId: string): Promise<ActionResult> {
  const viewer = await getViewerOrNull();
  if (!viewer) return fail("Log in again");
  const families = await getViewerFamilies(viewer);
  if (!families.some((f) => f.id === familyId)) return fail("That family was not found");
  (await cookies()).set(ACTIVE_FAMILY_COOKIE, familyId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: YEAR,
  });
  revalidatePath("/", "layout");
  return { ok: true };
}
