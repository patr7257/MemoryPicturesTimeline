"use client";

import { useEffect } from "react";

import { buttonVariants } from "@/components/ui/button";
import { isAppShell } from "@/lib/app-shell";

// Loading /app/link never consumes the token. Inside the shell the verify URL
// is followed at once; in a browser the visitor chooses. Both are plain
// anchors, so "Continue here" works even before the page has hydrated.
export function AppLinkChoices({
  verifyUrl,
  schemeUrl,
}: {
  verifyUrl: string;
  schemeUrl: string;
}) {
  useEffect(() => {
    if (isAppShell(window as never)) window.location.replace(verifyUrl);
  }, [verifyUrl]);

  return (
    <div className="flex flex-col gap-3">
      <a href={verifyUrl} className={buttonVariants({ size: "lg", className: "w-full" })}>
        Continue here
      </a>
      <a
        href={schemeUrl}
        className={buttonVariants({ size: "lg", variant: "outline", className: "w-full" })}
      >
        Open in the app
      </a>
      <p className="text-center text-sm text-muted-foreground">
        The link works once and expires 10 minutes after it was sent.
      </p>
    </div>
  );
}
