"use client";

// What the example shows instead of a form, plus the sign-up button the example
// and the walkthrough share. Sign-up happens on the web only: in the iPhone app
// the link opens Safari, as on the login page.
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { Route } from "next";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isAppShell } from "@/lib/app-shell";
import { cn } from "@/lib/utils";

const noChange = () => () => {};

// Whether this runs inside the iPhone app. False while rendering on the server.
export function useInAppShell(): boolean {
  return useSyncExternalStore(
    noChange,
    () => isAppShell(window),
    () => false,
  );
}

// Whether sign-up is open, asked from /signup/state. False until it says so.
export function useSignupOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/signup/state", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { open?: unknown } | null) => {
        if (live) setOpen(body?.open === true);
      })
      // Offline or blocked: the button keeps saying that sign-up opens soon.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return open;
}

// The button to /signup. Both labels lead there: the page explains a closed state.
export function SignUpButton({ className }: { className?: string }) {
  const open = useSignupOpen();
  const inApp = useInAppShell();
  return (
    <Button
      className={cn("h-12 w-full text-base", className)}
      nativeButton={false}
      render={<Link href="/signup" target={inApp ? "_blank" : undefined} rel={inApp ? "noopener" : undefined} />}
    >
      {open ? "Start for free" : "Sign-up opens soon"}
    </Button>
  );
}

// Where "Log in" goes: the app's login is its own page, browsers get the dialog
// on the front page.
export function useLoginHref(): Route {
  return (useInAppShell() ? "/login" : "/?login=1") as Route;
}

// Shown when something in the example needs an account of one's own.
export function AccountNeededSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const login = useLoginHref();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-md flex-col gap-2 p-6">
          <SheetHeader className="items-center p-0 pb-4 text-center">
            <SheetTitle className="font-hand text-4xl leading-tight">Account needed</SheetTitle>
            <SheetDescription className="text-base text-pretty">
              This is an example. With your own account you add your own vacations, photos and notes.
            </SheetDescription>
          </SheetHeader>
          <SignUpButton />
          <Button variant="outline" className="h-11 w-full text-sm" nativeButton={false} render={<Link href={login} />}>
            Log in
          </Button>
          <Button variant="ghost" className="h-11 w-full text-sm" onClick={() => onOpenChange(false)}>
            Not now
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
