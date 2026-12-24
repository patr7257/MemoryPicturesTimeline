"use client";

// Wraps the example and applies demoRoute to every plain click on a link in it,
// also in dialogs: React hands their clicks up to here.
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

import { useDemo } from "./DemoProvider";
import { demoRoute } from "./demo-route";

export function DemoLinks({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const demo = useDemo();

  // While capturing, so before the link's own handler, which then stands back.
  function onClickCapture(e: MouseEvent) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!(link instanceof HTMLAnchorElement) || link.origin !== window.location.origin) return;
    if (link.target && link.target !== "_self") return;
    const to = demoRoute(link.pathname + link.search + link.hash);
    if (to === "leave") return;
    e.preventDefault();
    if (to === "ask") demo?.ask();
    else router.push(to);
  }

  return (
    <div className="contents" onClickCapture={onClickCapture}>
      {children}
    </div>
  );
}
