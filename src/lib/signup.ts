// Public sign-up: what the form may contain and when a request is refused.
// Pure, unit tested. The lookups and writes are in signup-server.ts.
import { cleanFamilyName } from "./family-admin";
import { isValidEmail, normalizeEmail } from "./members";

export const PERSON_NAME_MAX = 60;
// The form's answers are kept this long; the mailed link itself is shorter lived.
export const SIGNUP_TTL_MS = 24 * 60 * 60 * 1000;
// One mail a minute to one address, and a ceiling for everybody together, so
// the form cannot be used to flood a stranger's inbox or our mail account.
export const RESEND_AFTER_MS = 60 * 1000;
export const MAX_REQUESTS_PER_HOUR = 60;

export const TOO_BUSY = "Too many people are signing up right now. Try again in an hour.";
export const CLOSED = "Sign-up is not open yet.";

export type Signup = { email: string; personName: string; familyName: string };

// Only "1" opens it, so an empty or misspelt value keeps strangers out.
export const signupOpen = (env: Record<string, string | undefined>): boolean => env.SIGNUP_OPEN === "1";

export function cleanSignup(input: unknown): { ok: true; value: Signup } | { ok: false; error: string } {
  const raw = (input ?? {}) as Record<string, unknown>;
  const personName = typeof raw.personName === "string" ? raw.personName.trim() : "";
  if (!personName) return { ok: false, error: "Enter your name" };
  if (personName.length > PERSON_NAME_MAX) {
    return { ok: false, error: `Keep your name to ${PERSON_NAME_MAX} characters or fewer` };
  }
  const family = cleanFamilyName(raw.familyName);
  if (!family.ok) return { ok: false, error: family.error };
  const email = typeof raw.email === "string" ? normalizeEmail(raw.email) : "";
  if (!isValidEmail(email)) return { ok: false, error: "Enter a valid email address" };
  return { ok: true, value: { email, personName, familyName: family.name } };
}

export type SignupStep = "send" | "already-sent" | "too-busy";

// previousAt: when this address last asked, null when it never did.
export function signupStep(facts: { previousAt: Date | null; lastHour: number; now: Date }): SignupStep {
  if (facts.previousAt && facts.now.getTime() - facts.previousAt.getTime() < RESEND_AFTER_MS) return "already-sent";
  return facts.lastHour >= MAX_REQUESTS_PER_HOUR ? "too-busy" : "send";
}

// Where a finished sign-up goes. Only a family made just now is asked about its
// plan, and never inside the iPhone app: nothing may be sold or priced there.
export const afterSignup = (result: "created" | "exists" | "none", inApp: boolean) =>
  result !== "created" ? "/timeline" : inApp ? "/settings/my-family" : "/signup/plan";

// Lets /signup/plan show once: set when the family is made, gone after "Continue".
export const PLAN_COOKIE = { name: "vt.plan", path: "/signup/plan" } as const;
export const PLAN_COOKIE_SECONDS = 60 * 60;

export const signupExpired = (createdAt: Date, now: Date): boolean =>
  now.getTime() - createdAt.getTime() > SIGNUP_TTL_MS;
