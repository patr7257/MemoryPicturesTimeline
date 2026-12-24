"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fingerprint, Mail } from "lucide-react";
import { toast } from "@/lib/toast";

import { CodeForm } from "@/components/auth/CodeForm";
import { authClient } from "@/lib/auth-client";
import { notePasskeyUsed } from "@/lib/passkey-memory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// newTab: inside the iPhone app a new tab is Safari, where the sign-up belongs.
// address: filled in for someone whose address is known already.
// signup: false for someone who was invited, and so has an account.
export function SignInForm({
  newTab = false,
  address = "",
  signup = true,
}: {
  newTab?: boolean;
  address?: string;
  signup?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(address);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  // iOS Safari requires the WebAuthn call to run inside the user gesture:
  // no awaits before signIn.passkey() in this handler.
  function signInWithPasskey() {
    void authClient.signIn.passkey().then((res) => {
      if (res?.error) {
        toast.error("Passkey sign-in did not work. Use the email link below.");
      } else {
        notePasskeyUsed();
        router.push("/");
        router.refresh();
      }
    });
  }

  async function sendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setSending(true);
    await authClient.signIn.magicLink({ email: address, callbackURL: "/" });
    setSending(false);
    // Always the same message: never reveals whether the address has an account.
    setSent(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <Button size="lg" className="h-11 w-full text-sm" onClick={signInWithPasskey}>
        <Fingerprint data-slot="icon" />
        Sign in with passkey
      </Button>

      <div className="flex items-center gap-3 text-muted-foreground">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs uppercase tracking-wide">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {sent ? (
        <CodeForm email={email.trim()} onAgain={() => setSent(false)} />
      ) : (
        <form onSubmit={sendMagicLink} className="flex flex-col gap-3">
          <Label htmlFor="email">Email me a sign-in link</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            enterKeyHint="send"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-11 text-base md:text-sm"
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={sending}
            className="h-11 w-full text-sm"
          >
            <Mail data-slot="icon" />
            {sending ? "Sending..." : "Send link"}
          </Button>
        </form>
      )}

      {signup && (
        <p className="border-t border-border pt-4 text-center text-sm">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            target={newTab ? "_blank" : undefined}
            rel={newTab ? "noopener" : undefined}
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            Click here to sign up
          </Link>
        </p>
      )}
    </div>
  );
}
