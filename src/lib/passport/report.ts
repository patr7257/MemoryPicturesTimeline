"use client";

// The one way the browser tells the server that something was done in the app.
// Best effort: a failure is never shown and never holds anything up. The server
// (/api/xp) checks it and decides whether it counts.
import { useEffect } from "react";

import type { XpReportKind } from "./events";
import { dayOf } from "./time";

type Extra = { tripId?: string; push?: string };

// Sent on this page load, per Copenhagen day: repeating it would change nothing.
const sent = new Set<string>();

export function reportXp(kind: XpReportKind, extra: Extra = {}): void {
  // The example family counts nothing, also for someone who is signed in.
  if (/^\/demo(\/|$)/.test(window.location.pathname)) return;
  const id = [kind, extra.tripId, extra.push, dayOf(Date.now())].join("|");
  if (sent.has(id)) return;
  sent.add(id);
  void fetch("/api/xp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, ...extra }),
    keepalive: true,
  }).then(
    (res) => {
      if (!res.ok) sent.delete(id);
    },
    () => sent.delete(id),
  );
}

// Reports once `when` is true (at once by default).
export function useXpEvent(kind: XpReportKind, { when = true, tripId }: { when?: boolean; tripId?: string } = {}): void {
  useEffect(() => {
    if (when) reportXp(kind, { tripId });
  }, [kind, when, tripId]);
}
