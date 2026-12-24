import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getViewerOrNull } from "@/lib/access";
import { isAppUserAgent } from "@/lib/app-shell";
import { SignInForm } from "@/components/auth/SignInForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LINK_EXPIRED } from "@/components/public/Landing";
import { HowItWorksButton } from "@/components/walkthrough/HowItWorksButton";
import { demoHref } from "@/lib/demo/ids";

// The iPhone app gets this page. A browser gets the front page with the same
// form as a dialog.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  // Only an allowed login skips the form: a removed member with a leftover
  // session stays here instead of bouncing between / and /login.
  if (await getViewerOrNull()) redirect("/timeline");
  const failed = (await searchParams).error !== undefined;
  if (!isAppUserAgent((await headers()).get("user-agent") ?? "")) {
    redirect(failed ? "/?login=1&error=link" : "/?login=1");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full max-w-sm -rotate-1 shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="font-hand text-4xl">Vacation Timeline</CardTitle>
          <CardDescription>
            {failed ? LINK_EXPIRED : "Your family's trips, down memory lane."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignInForm newTab />
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-center justify-center gap-x-2">
        <Link href={demoHref("/timeline")} className="inline-flex min-h-11 items-center px-3 font-semibold underline underline-offset-4">
          See the example
        </Link>
        <HowItWorksButton text="always" className="px-3" />
      </div>
    </main>
  );
}
