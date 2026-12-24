"use client";

// Tells the shared components that they are showing the example: its addresses
// start with /demo, and anything that would write asks for an account instead.
// Outside this provider nothing changes.
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Route } from "next";

import { AccountNeededSheet } from "@/components/demo/AccountNeededSheet";
import { DEMO_PREFIX, demoHref } from "@/lib/demo/ids";

export type DemoContextValue = {
  prefix: typeof DEMO_PREFIX;
  // Opens the "Account needed" sheet.
  ask: () => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);

// The example's context, or null in the real app.
export function useDemo(): DemoContextValue | null {
  return useContext(DemoContext);
}

// Turns an app address into the one for where we are: unchanged in the real
// app, under /demo in the example.
export function useAppHref(): (path: string) => Route {
  const inDemo = useContext(DemoContext) !== null;
  return useCallback((path: string) => (inDemo ? demoHref(path) : (path as Route)), [inDemo]);
}

// Wraps every page of the example and holds the one sheet they share.
export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ask = useCallback(() => setOpen(true), []);
  const value = useMemo<DemoContextValue>(() => ({ prefix: DEMO_PREFIX, ask }), [ask]);

  return (
    <DemoContext.Provider value={value}>
      {children}
      <AccountNeededSheet open={open} onOpenChange={setOpen} />
    </DemoContext.Provider>
  );
}
