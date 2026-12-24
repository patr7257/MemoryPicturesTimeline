"use client";

// The one button of an invitation. Only the press signs in: mail scanners open
// the page too, and that must not use the link up.
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";

import { SignInForm } from "@/components/auth/SignInForm";
import { Button, buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { inviteSchemeUrl, isAppShell, isIosBrowser } from "@/lib/app-shell";
import type { InviteAnswer } from "@/lib/invite-plugin";

const noopSubscribe = () => () => {};
// Only an iPhone or iPad browser is offered the app. False on the server.
const offerApp = () =>
  !isAppShell(window as never) && isIosBrowser(navigator.userAgent, navigator.maxTouchPoints);

export function JoinInvite({
  token,
  family,
  email,
  other,
}: {
  token: string;
  // What is joined, as it reads in a sentence.
  family: string;
  email: string;
  // Who is logged in here now, when that is someone else.
  other: string | null;
}) {
  const [step, setStep] = useState<"ask" | "busy" | "in" | "login">("ask");
  const [error, setError] = useState<string | null>(null);
  const app = useSyncExternalStore(noopSubscribe, offerApp, () => false);

  async function join() {
    setStep("busy");
    setError(null);
    const res = await authClient
      .$fetch<InviteAnswer>("/invite/accept", { method: "POST", body: { token, switchAccount: other !== null } })
      .catch(() => null);
    const answer = res?.data;
    if (answer?.ok) {
      setStep("in");
      // A full load: every signed-out page in memory is stale now.
      window.location.assign("/timeline");
    } else if (answer?.reason === "login") {
      setStep("login");
    } else if (answer) {
      // Used, expired, removed, or another login since the page was opened: the
      // page itself says which.
      window.location.reload();
    } else {
      setStep("ask");
      setError("That did not work. Wait a moment and try again.");
    }
  }

  if (step === "login") {
    return (
      <div className="flex flex-col gap-5">
        <p role="status" className="text-center text-sm text-pretty">
          One more step: log in with your email address, and you are in.
        </p>
        <SignInForm address={email} signup={false} />
      </div>
    );
  }
  if (step === "in") {
    return (
      <p role="status" className="font-hand py-3 text-center text-3xl leading-tight text-balance">
        Welcome to {family}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {other !== null && (
        <p className="text-center text-sm text-pretty">
          You are logged in here as <strong className="break-all">{other}</strong>. Joining logs that account out on this device.
        </p>
      )}
      <Button className="h-auto min-h-12 w-full py-2 text-base whitespace-normal" onClick={() => void join()} disabled={step === "busy"}>
        {step === "busy" ? "One moment..." : other === null ? `Join ${family}` : `Switch and join ${family}`}
      </Button>
      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
      {other !== null && (
        <Link href="/timeline" className={buttonVariants({ variant: "outline", className: "h-11 w-full" })}>
          Stay logged in as I am
        </Link>
      )}
      {app && (
        <a href={inviteSchemeUrl(token)} className={buttonVariants({ variant: "outline", className: "h-11 w-full" })}>
          Open in the app
        </a>
      )}
      <p className="text-center text-sm text-pretty text-muted-foreground">
        You join as <span className="break-all">{email}</span>. There is no password to choose.
      </p>
    </div>
  );
}
