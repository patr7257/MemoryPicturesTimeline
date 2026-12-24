// Looking at the app as someone on Basic, Explorer or Globetrotter, with the
// personal plans switched on, without a customer. Only under `pnpm dev`: open
// /dev/plan?as=basic (or explorer, globetrotter), and /dev/plan?as=off to stop. It
// is a cookie in that browser and changes nothing that is stored. Pure.
import { PERSON_PLANS, type PersonPlanId } from "./plans";

export const PREVIEW_COOKIE = "vt.plan-preview";

// The plan to pretend, or null. Never anything but null outside development.
export function previewPlan(nodeEnv: string | undefined, value: string | null | undefined): PersonPlanId | null {
  if (nodeEnv !== "development") return null;
  return PERSON_PLANS.find((p) => p.id === value)?.id ?? null;
}

// The answer of /dev/plan.
export function previewResponse(nodeEnv: string | undefined, as: string | null): Response {
  const plan = previewPlan(nodeEnv, as);
  if (nodeEnv !== "development" || (!plan && as !== "off")) return new Response("Not found", { status: 404 });
  const cookie = `${PREVIEW_COOKIE}=${plan ?? ""}; Path=/; HttpOnly; SameSite=Lax${plan ? "" : "; Max-Age=0"}`;
  return new Response(null, { status: 307, headers: { Location: "/timeline", "Set-Cookie": cookie, "Cache-Control": "no-store" } });
}
