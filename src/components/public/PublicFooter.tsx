import Link from "next/link";

import { SIDE_SAFE } from "@/components/public/side-safe";
import { cn } from "@/lib/utils";

const link = "inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline";

export function PublicFooter() {
  return (
    <footer className={cn("mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 border-t border-border py-8", SIDE_SAFE)}>
      <p className="font-hand mr-auto text-2xl">Vacation Timeline</p>
      <Link href="/subscriptions" className={link}>
        Subscriptions
      </Link>
      <Link href="/signup" className={link}>
        Create account
      </Link>
      <Link href="/login" className={link}>
        Log in
      </Link>
    </footer>
  );
}
