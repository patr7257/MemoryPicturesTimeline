// The end of every page of the example: the one way to start a timeline of your own.
import Link from "next/link";

import { demoHref } from "@/lib/demo/ids";

import { SignUpButton } from "./AccountNeededSheet";

export function DemoCard() {
  return (
    <section aria-labelledby="demo-card" className="mx-auto max-w-5xl px-4 pt-4 pb-8 sm:px-6 md:pb-16">
      <div className="flex flex-col items-center gap-3 bg-foreground px-6 py-10 text-center text-background [--focus:white]">
        <h2 id="demo-card" className="font-hand text-4xl leading-tight text-balance sm:text-5xl">
          Now make it yours
        </h2>
        <p className="max-w-md text-base text-pretty text-background/85">
          Your own timeline starts empty and fills up with your vacations, photos and notes.
        </p>
        <SignUpButton className="mt-3 max-w-xs" />
        <Link
          href={demoHref("/credits")}
          className="mt-1 inline-flex min-h-11 items-center text-sm text-background/75 underline underline-offset-4 hover:text-background"
        >
          Who took these photos
        </Link>
      </div>
    </section>
  );
}
