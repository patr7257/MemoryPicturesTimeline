"use client";

// The walkthrough as a page: the iPhone app's first launch. The app shows it
// once and then starts at its login, a browser may open it as often as it likes.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Walkthrough } from "@/components/walkthrough/Walkthrough";
import { introSeen, noteIntroSeen } from "@/components/walkthrough/intro-memory";
import { PANEL } from "@/components/walkthrough/walk";
import { isAppUserAgent } from "@/lib/app-shell";
import { cn } from "@/lib/utils";

export function WelcomeScreen() {
  const router = useRouter();
  // Empty paper until the device has said whether it was here before.
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (introSeen() && isAppUserAgent(navigator.userAgent)) router.replace("/login");
    else setShow(true);
  }, [router]);

  function leave() {
    noteIntroSeen();
    router.replace(isAppUserAgent(navigator.userAgent) ? "/login" : "/");
  }

  return (
    <main className="grid min-h-dvh place-items-center">
      {show && <Walkthrough page className={cn(PANEL, "shadow-[0_10px_40px_var(--paper-shadow)]")} onClose={leave} onFollow={noteIntroSeen} />}
    </main>
  );
}
