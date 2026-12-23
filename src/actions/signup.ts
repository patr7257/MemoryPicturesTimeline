"use server";

import { headers } from "next/headers";

import { fail, type ActionResult } from "@/lib/action-result";
import { auth, mayLogIn } from "@/lib/auth";
import { CLOSED, cleanSignup, signupOpen, TOO_BUSY } from "@/lib/signup";
import { storeSignup } from "@/lib/signup-server";

const GENERIC = "Something went wrong. Try again.";

// The answer is the same whether or not the address already has an account:
// then the mail is an ordinary sign-in link and no new family is made.
export async function requestSignup(input: {
  personName: string;
  familyName: string;
  email: string;
}): Promise<ActionResult> {
  if (!signupOpen(process.env)) return fail(CLOSED);
  const clean = cleanSignup(input);
  if (!clean.ok) return fail(clean.error);
  const { email } = clean.value;
  try {
    const known = await mayLogIn(email, { pendingSignups: false });
    if (!known) {
      const step = await storeSignup(clean.value);
      if (step === "too-busy") return fail(TOO_BUSY);
      if (step === "already-sent") return { ok: true };
    }
    await auth.api.signInMagicLink({
      body: { email, callbackURL: known ? "/timeline" : "/signup/complete" },
      headers: await headers(),
    });
    return { ok: true };
  } catch (err) {
    console.error("[signup] request failed", err instanceof Error ? err.name : "error");
    return fail(GENERIC);
  }
}
