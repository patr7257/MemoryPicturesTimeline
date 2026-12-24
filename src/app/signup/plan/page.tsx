import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { continueOnFree } from "@/app/signup/plan/actions";
import { SIDE_SAFE } from "@/components/public/side-safe";
import { getViewer } from "@/lib/access";
import { isAppUserAgent } from "@/lib/app-shell";
import { PLANS_FOR_SALE } from "@/lib/plans";
import { priceView, roomLabel, roomNote } from "@/lib/pricing-copy";
import { PLAN_COOKIE } from "@/lib/signup";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Choose a plan for your family" };

// Once, right after a family is made (/signup/complete). There is no payment
// yet, so only Free can be picked, and the page says so. Never in the iPhone app.
export default async function PlanPage() {
  await getViewer();
  const inApp = isAppUserAgent((await headers()).get("user-agent") ?? "");
  if (inApp || !(await cookies()).has(PLAN_COOKIE.name)) redirect("/timeline");
  return (
    <main className={cn("mx-auto w-full max-w-5xl py-10 sm:py-16", SIDE_SAFE)}>
      <h1 className="font-hand text-5xl leading-none text-balance sm:text-6xl">Choose a plan for your family</h1>
      <p className="mt-4 max-w-2xl text-lg text-pretty">
        One plan covers everyone in the family. You start on Free. The larger plans are not for sale yet, so there is nothing to pay.
      </p>
      <form action={continueOnFree}>
        <fieldset className="mt-8">
          <legend className="sr-only">Plan</legend>
          <div className="grid gap-4 lg:grid-cols-3">
            {PLANS_FOR_SALE.map((plan) => {
              const free = plan.monthlyDkk === 0;
              const price = priceView(plan, "monthly");
              return (
                <label
                  key={plan.id}
                  className={cn(
                    "flex flex-col border-2 bg-card p-6 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground",
                    free ? "cursor-pointer border-foreground" : "cursor-not-allowed border-border",
                  )}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-hand text-4xl leading-none">{plan.name}</span>
                    <input type="radio" name="plan" value={plan.id} defaultChecked={free} disabled={!free} className="size-5 accent-foreground" />
                  </span>
                  <span className="mt-4 text-2xl font-bold tabular-nums">{roomLabel(plan)}</span>
                  <span>{roomNote(plan)}</span>
                  <span className="mt-4 font-semibold tabular-nums">
                    {price.amount} {price.per}
                  </span>
                  <span className="mt-1 text-sm text-muted-foreground">{free ? "Your plan from today" : "Not for sale yet"}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <button
          type="submit"
          className="mt-8 flex h-12 w-full items-center justify-center rounded-lg bg-foreground px-8 text-lg font-bold text-background transition-colors duration-100 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:w-auto"
        >
          Continue with Free
        </button>
      </form>
    </main>
  );
}
