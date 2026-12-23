"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { requestSignup } from "@/actions/signup";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const field = "h-12 bg-card px-3 text-base md:text-base";

export function SignupForm() {
  const [personName, setPersonName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await requestSignup({ personName, familyName, email });
      if (res.ok) setSentTo(email.trim());
      else setError(res.error);
    });
  }

  if (sentTo) {
    return (
      <div role="status">
        <h2 className="font-hand text-4xl leading-tight">Check your email</h2>
        <p className="mt-3 text-pretty">
          We sent a link to <strong className="break-all">{sentTo}</strong>. Open it within 10 minutes and your family is ready.
        </p>
        <p className="mt-3 text-pretty text-muted-foreground">
          Nothing there? Look in the spam folder, or wait a minute and try again.
        </p>
        <button
          type="button"
          onClick={() => setSentTo(null)}
          className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          Change the address or send it again
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="signup-name" className="text-base">Your name</Label>
        <Input id="signup-name" autoComplete="given-name" maxLength={60} required value={personName} onChange={(e) => setPersonName(e.target.value)} className={field} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="signup-family" className="text-base">What is your family called?</Label>
        <Input id="signup-family" autoComplete="off" maxLength={60} required value={familyName} onChange={(e) => setFamilyName(e.target.value)} className={field} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="signup-email" className="text-base">Email</Label>
        <Input id="signup-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        <p className="text-sm text-muted-foreground">You log in with a link we send here. There is no password to remember.</p>
      </div>
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 items-center justify-center rounded-lg bg-foreground font-bold text-background transition-colors duration-100 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60"
      >
        {pending ? "Sending the link..." : "Create the family"}
      </button>
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Log in
        </Link>
      </p>
    </form>
  );
}
