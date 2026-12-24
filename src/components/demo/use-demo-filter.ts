"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { demoResolveFilter, parseDemoFilter } from "@/lib/demo/views";

// The people filter of the example, read in the browser: reading it on the server
// would stop the pages from being built ahead of time.
export function useDemoFilter() {
  const params = useSearchParams();
  return useMemo(() => {
    const parsed = parseDemoFilter(params);
    return { parsed, resolved: demoResolveFilter(parsed.selection) };
  }, [params]);
}
