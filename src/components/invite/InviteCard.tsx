// The page an invitation mail opens (/app/link?invite=...). Showing it changes
// nothing, so it may be opened as often as anyone likes.
import Link from "next/link";

import { SignInForm } from "@/components/auth/SignInForm";
import { JoinInvite } from "@/components/invite/JoinInvite";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { familyLabel, INVITE_TTL_DAYS } from "@/lib/invite";
import { findInvite } from "@/lib/invite-server";
import { getSession } from "@/lib/session";

export async function InviteCard({ token }: { token: string }) {
  const [invite, session] = await Promise.all([findInvite(token), getSession()]);
  const here = session?.user.email.toLowerCase() ?? null;

  if (invite.state === "removed") {
    return (
      <Shell title="This invitation is no longer valid" text="Ask the person who invited you to send a new one.">
        <Link href="/" className={buttonVariants({ variant: "outline", className: "h-11 w-full" })}>
          Go to Vacation Timeline
        </Link>
      </Shell>
    );
  }
  if (invite.state === "unknown") {
    return (
      <Shell
        title="This link does not work"
        text="If you have had a newer invitation, use the button in that mail. Otherwise log in with the address you were invited with."
      >
        <SignInForm signup={false} />
      </Shell>
    );
  }

  const family = invite.family ? familyLabel(invite.family.name) : "Vacation Timeline";
  if (invite.state === "ready") {
    return (
      <Shell
        title={`Welcome to ${family}`}
        text={`${invite.by} invited you to see the family's vacations: the photos, the places and the stories.`}
      >
        <JoinInvite token={token} family={family} email={invite.email} other={here !== null && here !== invite.email ? here : null} />
      </Shell>
    );
  }
  if (here === invite.email) {
    return (
      <Shell title="You are in already" text={`You have joined ${family}.`}>
        <Link href="/timeline" className={buttonVariants({ className: "h-12 w-full text-base" })}>
          Open the timeline
        </Link>
      </Shell>
    );
  }
  return (
    <Shell
      title={invite.state === "used" ? "This invitation has been used" : "This invitation has run out"}
      text={
        invite.state === "used"
          ? "The button works once. You are still welcome: log in with your address below."
          : `The button lasts ${INVITE_TTL_DAYS} days. You are still welcome: log in with your address below.`
      }
    >
      <SignInForm address={invite.email} signup={false} />
    </Shell>
  );
}

function Shell({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-sm shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="font-hand text-4xl leading-tight text-balance">
            <h1>{title}</h1>
          </CardTitle>
          <CardDescription className="text-sm text-pretty">{text}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}
