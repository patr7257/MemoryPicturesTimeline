"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cleanCode } from "@/lib/app-shell";
import { authClient } from "@/lib/auth-client";

// After "Send link": the mail holds a link and six digits. The digits sign in
// right here, also where the link would open another browser.
export function CodeForm({ email, onAgain }: { email: string; onAgain: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(null);
    const res = await authClient.signIn.emailOtp({ email, otp: value }).catch(() => null);
    if (res && !res.error) {
      // A full load: every signed-out page in memory is stale now.
      window.location.assign("/timeline");
      return;
    }
    setBusy(false);
    setCode("");
    setError(res ? "That code is wrong or too old. Try again, or send a new mail." : "No connection. Try again.");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit(code);
      }}
      className="flex flex-col gap-3"
    >
      <p role="status" className="text-center text-sm text-pretty text-muted-foreground">
        If that address has an account, a mail is on its way. Open the link in it, or type its code here.
      </p>
      <Label htmlFor="code">Code from the mail</Label>
      <Input
        id="code"
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        enterKeyHint="go"
        placeholder="6 digits"
        value={code}
        disabled={busy}
        aria-invalid={error !== null}
        aria-describedby={error ? "code-error" : undefined}
        onChange={(e) => {
          const next = cleanCode(e.target.value);
          setCode(next);
          void submit(next);
        }}
        className="h-12 text-center text-xl font-semibold tracking-[0.3em] placeholder:text-base placeholder:font-normal placeholder:tracking-normal md:text-xl"
      />
      {error && (
        <p id="code-error" role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || code.length !== 6} className="h-11 w-full text-sm">
        {busy ? "Signing in..." : "Sign in"}
      </Button>
      <Button type="button" variant="ghost" className="h-11 w-full text-sm" onClick={onAgain}>
        Send a new mail
      </Button>
    </form>
  );
}
