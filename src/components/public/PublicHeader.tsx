"use client";

// The top bar of the public pages. Log in opens as a dialog here; the page at
// /login is for the iPhone app, and for browsers it opens this dialog.
import Link from "next/link";
import { useState } from "react";

import { SignInForm } from "@/components/auth/SignInForm";
import { cn } from "@/lib/utils";
import { SIDE_SAFE } from "@/components/public/side-safe";
import { HowItWorksButton } from "@/components/walkthrough/HowItWorksButton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const quiet =
  "inline-flex h-11 items-center rounded-lg px-3 font-semibold transition-colors duration-100 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:px-4";

export function PublicHeader({
  signedIn,
  loginOpen = false,
  notice = null,
}: {
  signedIn: boolean;
  loginOpen?: boolean;
  // Why the dialog opened by itself, for example an expired link.
  notice?: string | null;
}) {
  const [open, setOpen] = useState(loginOpen);

  function change(next: boolean) {
    setOpen(next);
    // A reload after closing must not open it again.
    if (!next && window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }

  return (
    <header className={cn("mx-auto flex w-full max-w-6xl items-center justify-between gap-3 pt-[max(1rem,env(safe-area-inset-top))]", SIDE_SAFE)}>
      <Link href="/" className="inline-flex min-h-11 items-center font-hand text-2xl leading-none whitespace-nowrap min-[390px]:text-3xl sm:text-4xl">
        Vacation Timeline
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1">
        <Link href="/subscriptions" className={cn(quiet, "hidden sm:inline-flex")}>
          Subscriptions
        </Link>
        <HowItWorksButton member={signedIn} text="sm" onLogin={() => change(true)} className="rounded-lg hover:bg-secondary sm:px-4" />
        {signedIn ? (
          <Link href="/timeline" className={quiet}>
            Your timeline
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => change(true)}
            className="inline-flex h-11 items-center rounded-lg bg-foreground px-5 whitespace-nowrap font-bold text-background transition-colors duration-100 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Log in
          </button>
        )}
      </nav>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="gap-6 p-6 pt-8 text-sm sm:max-w-md sm:p-8">
          <DialogHeader className="text-center">
            <DialogTitle className="font-hand text-4xl leading-tight">Welcome back</DialogTitle>
            <DialogDescription className="text-sm">
              {notice ?? "Log in to see your family's vacations."}
            </DialogDescription>
          </DialogHeader>
          <SignInForm />
        </DialogContent>
      </Dialog>
    </header>
  );
}
