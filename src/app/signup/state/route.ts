// Whether sign-up is open, for pages built ahead of time (the example and the
// walkthrough). Public; says nothing but that one flag.
import { signupOpen } from "../../../lib/signup";

// Read on every request: a prebuilt answer would freeze the value at build time.
export const dynamic = "force-dynamic";

// Answers { open: boolean }.
export function GET(): Response {
  return Response.json({ open: signupOpen(process.env) });
}
