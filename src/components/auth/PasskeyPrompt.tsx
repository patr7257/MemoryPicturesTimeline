"use client";

// Offers a passkey right after a login by mail, on a device that has none
// (shouldOfferPasskey). Mounted in the signed-in layout, which stays mounted
// between pages, so it asks at most once per visit. "Not now" is remembered.
import { useEffect, useState } from "react";
import { Fingerprint } from "lucide-react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { readPasskeyMemory, writePasskeyMemory } from "@/lib/passkey-memory";
import { ASK_AGAIN_MS, deviceName, shouldOfferPasskey } from "@/lib/passkeys";

const SETTLE_MS = 800;

export function PasskeyPrompt({ userId, hasPasskeys }: { userId: string; hasPasskeys: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    async function check() {
      // The page that manages passkeys already offers it.
      if (window.location.pathname === "/settings/security") return;
      if (!shouldOfferPasskey(readPasskeyMemory(userId), hasPasskeys, Date.now())) return;
      // An open dialog hides the page behind it from screen readers, and a page
      // still starting up must not be touched: wait until it has loaded.
      if (document.readyState !== "complete") await new Promise((done) => window.addEventListener("load", done, { once: true }));
      await new Promise((done) => setTimeout(done, SETTLE_MS));
      const able = await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false);
      if (live && able) setOpen(true);
    }
    void check();
    return () => {
      live = false;
    };
    // Only on arrival: a passkey deleted later must not bring it up mid-visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function later() {
    writePasskeyMemory(userId, { askAfter: Date.now() + ASK_AGAIN_MS });
    setOpen(false);
  }

  // WebAuthn needs the tap itself: no await before the call.
  function create() {
    setBusy(true);
    setError(null);
    void authClient.passkey
      .addPasskey({ name: deviceName(navigator.userAgent, navigator.maxTouchPoints) })
      .then((res) => {
        const code = (res?.error as { code?: string } | null | undefined)?.code;
        // This device, or the keychain it shares, already holds one.
        const already = code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED";
        if (res?.error && !already) {
          setError("That did not work. Try again, or do it later in Settings.");
          return;
        }
        writePasskeyMemory(userId, { here: true });
        setOpen(false);
        toast.success(already ? "This device already has a passkey." : "Done. Next time you log in with one tap.");
      })
      .catch(() => setError("That did not work. Try again, or do it later in Settings."))
      .finally(() => setBusy(false));
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && later()}>
      <DialogContent className="gap-6 p-6 pt-8 text-sm sm:max-w-md sm:p-8">
        <DialogHeader className="items-center text-center">
          <span className="mb-2 flex size-16 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Fingerprint aria-hidden className="size-9" strokeWidth={1.5} />
          </span>
          <DialogTitle className="font-hand text-4xl leading-tight">Skip the email next time</DialogTitle>
          <DialogDescription className="text-base text-pretty">
            Create a passkey, and next time you open the app with your face, fingerprint or screen lock. Otherwise we mail you a new link each time.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-center font-semibold text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button className="h-12 text-base" onClick={create} disabled={busy}>
            {busy ? "Waiting for your device..." : "Create passkey"}
          </Button>
          <Button variant="ghost" className="h-11 text-sm" onClick={later} disabled={busy}>
            Not now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
