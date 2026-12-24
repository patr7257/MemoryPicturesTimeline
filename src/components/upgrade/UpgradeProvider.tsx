"use client";

// Holds what is locked for the viewer (getLockedOffers). Mounted by the app's
// layout only: without it, as in the example, nothing is locked.
import { createContext, useContext } from "react";

import type { FeatureId } from "@/lib/features";
import type { LockedOffers } from "@/lib/upgrade";

const LockedContext = createContext<LockedOffers | null>(null);

export function UpgradeProvider({ locked, children }: { locked: LockedOffers; children: React.ReactNode }) {
  return <LockedContext.Provider value={locked}>{children}</LockedContext.Provider>;
}

export const useLockedOffers = () => useContext(LockedContext);

// The popup's content when the feature is locked, else null.
export function useLocked(feature: FeatureId) {
  return useLockedOffers()?.[feature] ?? null;
}
