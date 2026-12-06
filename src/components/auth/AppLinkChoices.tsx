"use client";

import { useEffect, useSyncExternalStore } from "react";

import { buttonVariants } from "@/components/ui/button";
import { isAppShell, isIosBrowser } from "@/lib/app-shell";

const noopSubscribe = () => () => {};
// "shell" in the app, "choose" in an iPhone or iPad browser, "go" elsewhere.
// The server snapshot is "server": only "Continue here", which is also the
// whole page without JavaScript.
type Mode = "server" | "shell" | "choose" | "go";
function snapshot(): Mode {
  if (isAppShell(window as never)) return "shell";
  return isIosBrowser(navigator.userAgent, navigator.maxTouchPoints) ? "choose" : "go";
}

// Loading /app/link never consumes the token. Inside the shell, and in any
// browser that is not an iPhone or iPad, the verify URL is followed at once.
// On iPhone and iPad the visitor chooses between the browser and the app.
export function AppLinkChoices({
  verifyUrl,
  schemeUrl,
}: {
  verifyUrl: string;
  schemeUrl: string;
}) {
  const mode = useSyncExternalStore<Mode>(noopSubscribe, snapshot, () => "server");

  useEffect(() => {
    if (mode === "shell" || mode === "go") window.location.replace(verifyUrl);
  }, [mode, verifyUrl]);

  return (
    <div className="flex flex-col gap-3">
      <a href={verifyUrl} className={buttonVariants({ size: "lg", className: "w-full" })}>
        Continue here
      </a>
      {mode === "choose" ? (
        <a
          href={schemeUrl}
          className={buttonVariants({ size: "lg", variant: "outline", className: "w-full" })}
        >
          Open in the app
        </a>
      ) : null}
      <p className="text-center text-sm text-muted-foreground">
        The link works once and expires 10 minutes after it was sent.
      </p>
    </div>
  );
}
