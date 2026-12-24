import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { AppLinkChoices } from "@/components/auth/AppLinkChoices";
import { InviteCard } from "@/components/invite/InviteCard";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { appLinkTarget, INVITE_PARAM } from "@/lib/app-shell";

// Where the sign-in mail and the invitation mail land. No session needed, and loading it does not use
// up the token (only the verify URL does). The token is in the query, so the
// page never sends a referrer.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function requestOrigin(): Promise<string> {
  // The base URL Better Auth uses (src/lib/auth.ts); the request host only in
  // local dev where it is unset.
  const configured = process.env.BETTER_AUTH_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to the request host
    }
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "vacationtimeline.com";
  const proto =
    h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function first(value: string | string[] | undefined): string | null {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

export default async function AppLinkPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const invite = first(sp[INVITE_PARAM]);
  if (invite) return <InviteCard token={invite} />;
  let target: ReturnType<typeof appLinkTarget> = null;
  try {
    target = appLinkTarget(first(sp.token), first(sp.callbackURL), await requestOrigin());
  } catch {
    target = null; // an unusable Host header: treat like a bad link
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-sm -rotate-1 shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="font-hand text-4xl">Vacation Timeline</CardTitle>
          <CardDescription>
            {target ? "Your sign-in link is ready." : "This sign-in link is not valid any more."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {target ? (
            <AppLinkChoices verifyUrl={target.verifyUrl} schemeUrl={target.schemeUrl} />
          ) : (
            <Link href="/login" className={buttonVariants({ size: "lg", className: "w-full" })}>
              Back to sign in
            </Link>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
