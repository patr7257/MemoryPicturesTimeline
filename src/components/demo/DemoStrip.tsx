// The line below the header that says what this is, on every page of the example.
import Link from "next/link";
import { Play } from "lucide-react";

import { demoHref } from "@/lib/demo/ids";

export function DemoStrip({ family }: { family: string }) {
  return (
    <aside aria-label="About this example" className="border-b border-border bg-accent/50">
      <div className="mx-auto flex min-h-11 max-w-5xl items-center gap-3 px-4 sm:px-6">
        <span className="shrink-0 border border-foreground/50 px-1.5 py-0.5 text-[11px] leading-none font-bold tracking-widest">
          EXAMPLE
        </span>
        <p className="min-w-0 flex-1 py-1.5 text-[13px] leading-snug sm:text-sm">
          This is {family}. They are made up.
          <span className="hidden md:inline"> Yours starts empty and fills up with your own photos.</span>
        </p>
        {/* In the app this is in the menu behind the avatar, which the example has not. */}
        <Link
          href={demoHref("/slideshow")}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
        >
          <Play aria-hidden className="size-4" />
          Slideshow
        </Link>
      </div>
    </aside>
  );
}
