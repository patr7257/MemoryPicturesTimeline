"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, BellOff, Send, Share } from "lucide-react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { PlanLock } from "@/components/upgrade/PlanLock";
import { useUpgrade } from "@/components/upgrade/useUpgrade";
import {
  currentSupport,
  enablePush,
  isInstalledApp,
  reconcile,
  switchOffPush,
  type PushState,
} from "@/lib/push/client";
import { blockedNotice, type PushSupport } from "@/lib/push/client-decisions";
import type { UpgradeReason } from "@/lib/action-result";
import type { FeatureId } from "@/lib/features";
import {
  NOTIFICATION_TYPE_KEYS,
  NOTIFICATION_TYPES,
  type NotificationType,
} from "@/lib/push/registry";

// The types that need a personal plan.
const NEEDS_PLAN: Partial<Record<NotificationType, FeatureId>> = { on_this_day: "on_this_day" };

type Prefs = Record<NotificationType, boolean>;

export function PushSettings() {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [state, setState] = useState<PushState>("off");
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [busy, setBusy] = useState(false);
  const upgrade = useUpgrade();

  useEffect(() => {
    setSupport(currentSupport());
    void reconcile().then(setState).catch(() => {});
    void fetch("/api/push/prefs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { prefs: Prefs } | null) => d && setPrefs(d.prefs))
      .catch(() => {});
  }, []);

  // Runs from the click so the permission prompt keeps its user gesture.
  async function turnOn() {
    setBusy(true);
    try {
      const next = await enablePush();
      setState(next);
      if (next === "denied") toast.error(blockedNotice(isInstalledApp()));
      if (next === "not-configured") toast.error("Push is not configured on the server yet.");
    } catch {
      toast.error("Could not switch notifications on.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    await switchOffPush();
    setState("off");
    setBusy(false);
  }

  async function toggle(type: NotificationType, enabled: boolean) {
    const before = prefs;
    setPrefs((p) => (p ? { ...p, [type]: enabled } : p));
    const res = await fetch("/api/push/prefs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [type]: enabled }),
    }).catch(() => null);
    if (res?.ok) {
      setPrefs(((await res.json()) as { prefs: Prefs }).prefs);
    } else {
      setPrefs(before);
      const body = (await res?.json().catch(() => null)) as ({ error: string } & UpgradeReason) | null;
      if (!body || !upgrade.refused(body)) toast.error("Could not save.");
    }
  }

  async function sendTest() {
    const res = await fetch("/api/push/test", { method: "POST" }).catch(() => null);
    if (res?.ok) toast.success("Test sent. It should arrive in a moment.");
    else toast.error("Test not sent (push may be disabled in this environment).");
  }

  if (support === null) return null;

  if (support === "ios-needs-install") {
    return (
      <div className="rounded-lg border bg-card p-5 text-sm">
        <p className="font-medium">Install the app first</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            Tap <Share className="inline size-4" aria-label="Share" /> in Safari.
          </li>
          <li>Choose &quot;Add to Home Screen&quot;.</li>
          <li>Open Vacation Timeline from the Home Screen and switch notifications on here.</li>
        </ol>
      </div>
    );
  }
  if (support === "unsupported") {
    return <p className="text-sm text-muted-foreground">This browser cannot receive notifications.</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      {support === "app-shell" ? (
        <p className="rounded-lg border bg-card p-5 text-sm">
          The iPhone app cannot send messages to your phone yet: look under the bell at the top. Your choices below
          are saved to your account and count on every device where notifications are on.
        </p>
      ) : (
      <div className="flex flex-wrap items-center gap-3">
        {state === "on" ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-sm">
              <Bell className="size-4" /> Notifications are on for this device
            </span>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void turnOff()}>
              <BellOff data-slot="icon" />
              Switch off
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void sendTest()}>
              <Send data-slot="icon" />
              Send test
            </Button>
          </>
        ) : (
          <>
            <Button disabled={busy || state === "denied"} onClick={() => void turnOn()}>
              <Bell data-slot="icon" />
              Switch notifications on
            </Button>
            {state === "denied" && (
              <p className="text-sm text-muted-foreground">{blockedNotice(isInstalledApp())}</p>
            )}
            {state === "not-configured" && (
              <p className="text-sm text-muted-foreground">Push is not configured on the server yet.</p>
            )}
          </>
        )}
      </div>
      )}

      <p className="max-w-prose text-pretty text-muted-foreground">
        Choose what is sent to your devices. What you switch off still shows up quietly under the bell and on{" "}
        <Link href="/notifications" className="font-medium text-foreground underline underline-offset-4">
          all notifications
        </Link>
        .
      </p>

      <ul className="flex flex-col gap-3">
        {NOTIFICATION_TYPE_KEYS.map((type) => {
          const def = NOTIFICATION_TYPES[type];
          const feature = NEEDS_PLAN[type];
          const locked = feature !== undefined && upgrade.isLocked(feature);
          return (
            <li key={type} className="flex items-start gap-3">
              <input
                id={`pref-${type}`}
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-primary"
                checked={locked ? false : prefs ? prefs[type] : true}
                disabled={!locked && (!prefs || !def.userCanDisable)}
                onChange={(e) => (locked ? upgrade.ask(feature) : void toggle(type, e.target.checked))}
              />
              <label htmlFor={`pref-${type}`} className="flex flex-col">
                <span className="flex flex-wrap items-center gap-x-2 font-medium">
                  {def.label}
                  {feature && <PlanLock feature={feature} />}
                </span>
                <span className="text-sm text-muted-foreground">{def.description}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {upgrade.popup}
    </div>
  );
}
