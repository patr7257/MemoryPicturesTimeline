import Link from "next/link";

const link = "inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline";

export function PublicFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-1 border-t border-border px-5 py-8">
      <p className="font-hand mr-auto text-2xl">Vacation Timeline</p>
      <Link href="/subscriptions" className={link}>
        Subscriptions
      </Link>
      <Link href="/signup" className={link}>
        Sign up
      </Link>
      <Link href="/login" className={link}>
        Log in
      </Link>
    </footer>
  );
}
