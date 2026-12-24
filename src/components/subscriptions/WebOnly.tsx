"use client";

import { useInAppShell } from "@/components/demo/AccountNeededSheet";

// The iPhone app may not show prices, plans to buy or a way to them (App Store
// guideline 3.1.3(f)). The server already leaves them out by the user agent;
// this is the second lock, for an app the server did not recognise.
export function WebOnly({ children }: { children: React.ReactNode }) {
  return useInAppShell() ? null : children;
}
