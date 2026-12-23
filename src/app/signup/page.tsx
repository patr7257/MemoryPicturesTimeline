import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { PublicHeader } from "@/components/public/PublicHeader";
import { SignupForm } from "@/components/public/SignupForm";
import { Scene } from "@/components/subscriptions/PlanArt";
import { SIDE_SAFE } from "@/components/public/side-safe";
import { getViewerOrNull } from "@/lib/access";
import { isAppUserAgent } from "@/lib/app-shell";
import { PLANS } from "@/lib/plans";
import { PAGE_TEXT } from "@/lib/pricing-copy";
import { CLOSED, signupOpen } from "@/lib/signup";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign up | Vacation Timeline" };

// The iPhone app sends people here in Safari; they log in to the app afterwards.
export default async function SignupPage() {
  if (await getViewerOrNull()) redirect("/timeline");
  const open = signupOpen(process.env);
  const inApp = isAppUserAgent((await headers()).get("user-agent") ?? "");
  return (
    <>
      {inApp ? null : <PublicHeader signedIn={false} />}
      <main className={cn("mx-auto grid w-full max-w-6xl gap-12 py-10 sm:py-16 lg:grid-cols-[1fr_1fr] lg:items-center", SIDE_SAFE)}>
        <div>
          <h1 className="font-hand text-6xl leading-none text-balance sm:text-7xl">Start your family&apos;s timeline</h1>
          <p className="mt-4 max-w-md text-lg text-pretty">
            Free for {PLANS.free.maxVacations} vacations with {PLANS.free.maxPhotosPerVacation} photos in each. You invite the rest of the family when you are in.
          </p>
          <div aria-hidden className="mt-10 hidden w-80 -rotate-2 bg-card p-3 pb-12 shadow-[0_6px_24px_var(--paper-shadow)] lg:block">
            <div className="h-48 overflow-hidden">
              <Scene id="beach" />
            </div>
          </div>
        </div>
        <div className="bg-card p-6 shadow-[0_6px_24px_var(--paper-shadow)] sm:p-10">
          {open ? (
            <SignupForm />
          ) : (
            <>
              <h2 className="font-hand text-4xl leading-tight">{CLOSED}</h2>
              <p className="mt-3 text-pretty">
                We are getting the last things ready. If someone in your family already uses Vacation Timeline, ask them to invite you.
              </p>
            </>
          )}
          <p className="mt-6 border-t border-border pt-5 text-sm text-pretty text-muted-foreground">{PAGE_TEXT.backupText}</p>
        </div>
      </main>
    </>
  );
}
