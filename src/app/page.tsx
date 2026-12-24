import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { Landing } from "@/components/public/Landing";
import { appEntry } from "@/components/walkthrough/walk";
import { getViewerOrNull } from "@/lib/access";
import { isAppUserAgent } from "@/lib/app-shell";
import { signupOpen } from "@/lib/signup";

// Signed in, the timeline is the home screen: "/" stays valid for the installed
// app's start_url and for old push links. The iPhone app goes to the walkthrough,
// which it shows once before its login page. Everyone else gets the public front page.
export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ login?: string | string[]; error?: string | string[] }>;
}) {
  if (await getViewerOrNull()) redirect("/timeline");
  const { login, error } = await searchParams;
  const failed = error !== undefined;
  if (isAppUserAgent((await headers()).get("user-agent") ?? "")) {
    redirect(appEntry({ login: login !== undefined, failed }));
  }
  return <Landing signupOpen={signupOpen(process.env)} loginOpen={login !== undefined || failed} linkFailed={failed} />;
}
