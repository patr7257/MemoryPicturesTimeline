"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { PLAN_COOKIE } from "@/lib/signup";

// Free is what every new family is on already, so there is nothing to store.
export async function continueOnFree(): Promise<void> {
  (await cookies()).delete(PLAN_COOKIE);
  redirect("/settings/my-family");
}
