"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { subscriptionHrefOfHash } from "@/lib/subscription-hash";

// The server never sees a hash, so an old #family-plan link opens its tab here.
export function OldPlanLinks() {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      const href = subscriptionHrefOfHash(window.location.hash);
      if (href) router.replace(href as Route, { scroll: false });
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [router]);
  return null;
}
