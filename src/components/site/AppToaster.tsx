"use client";

import { useEffect } from "react";
import { Toaster, toast } from "sonner";

// Level with the app name in the top bar: clear of the clock and the camera
// cut-out on a phone. A press anywhere removes what is showing, and still does
// what it was meant for.
export function AppToaster() {
  useEffect(() => {
    const dismiss = () => toast.dismiss();
    document.addEventListener("pointerdown", dismiss, { capture: true, passive: true });
    return () => document.removeEventListener("pointerdown", dismiss, { capture: true });
  }, []);
  const top = "calc(env(safe-area-inset-top, 0px) + 4px)";
  return <Toaster position="top-center" richColors style={{ fontFamily: "inherit" }} offset={{ top }} mobileOffset={{ top }} />;
}
