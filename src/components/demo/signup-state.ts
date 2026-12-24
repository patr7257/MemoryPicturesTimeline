// Whether sign-up is open, for the pages built ahead of time. Kept once it is
// known, so a button that appears later says the right thing from the start.
let known: boolean | null = null;

/** The last answer, null before the first one. */
export const signupState = (): boolean | null => known;

/** Asks /signup/state. Offline or blocked, the last answer stands. */
export async function askSignupState(): Promise<boolean | null> {
  try {
    const res = await fetch("/signup/state", { cache: "no-store" });
    const body: { open?: unknown } | null = res.ok ? await res.json() : null;
    if (typeof body?.open === "boolean") known = body.open;
  } catch {
    // Nothing new to say.
  }
  return known;
}

/** Never says that sign-up is closed before the site has said so. */
export const signUpLabel = (open: boolean | null): string =>
  open === null ? "Sign up" : open ? "Start for free" : "Sign-up opens soon";
