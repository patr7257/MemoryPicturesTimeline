"use client";

// Mounted once for the signed-in pages: reports the first look at the app each
// day, and a notification that brought someone here, which is then read under the
// bell too. The marker on the address is dropped as soon as it is read.
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { markRead } from "@/lib/notifications/client";
import { PUSH_PARAM } from "@/lib/passport/events";
import { reportXp } from "@/lib/passport/report";

export function ActivityReporter() {
  const pathname = usePathname();
  const params = useSearchParams();
  const push = params.get(PUSH_PARAM);

  useEffect(() => {
    const seen = () => {
      if (document.visibilityState === "visible") reportXp("app_open");
    };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [pathname]);

  useEffect(() => {
    if (push === null) return;
    reportXp("notification_open", { push });
    void markRead(push);
    const url = new URL(window.location.href);
    url.searchParams.delete(PUSH_PARAM);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [push]);

  return null;
}
