"use client";

// The bell of the signed-in app. The count is asked for when a page opens and when
// the app comes back into view, never on a timer; the list only when it is opened.
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { fetchNotifications, fetchUnread, markRead, READ_EVENT, SAVED_EVENT } from "@/lib/notifications/client";
import { IN_POPUP, withRead } from "@/lib/notifications/rules";
import type { NotificationItem } from "@/lib/notifications/types";
import { reportXp } from "@/lib/passport/report";
import { toast } from "@/lib/toast";

import { BellView } from "./BellView";

// Moving through the app quickly asks once.
const MIN_GAP_MS = 20_000;

export function NotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [list, setList] = useState<{ items: NotificationItem[]; now: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const askedAt = useRef(0);
  // Only the newest answer counts, of the count and of the list.
  const turn = useRef(0);
  const listTurn = useRef(0);

  const refresh = useCallback(async (force: boolean) => {
    if (!force && Date.now() - askedAt.current < MIN_GAP_MS) return;
    askedAt.current = Date.now();
    const mine = ++turn.current;
    const n = await fetchUnread();
    if (n !== null && mine === turn.current) setUnread(n);
  }, []);

  useEffect(() => {
    void refresh(false);
  }, [pathname, refresh]);

  useEffect(() => {
    const onSeen = () => {
      if (document.visibilityState === "visible") void refresh(false);
    };
    const onRead = (e: Event) => {
      const read = (e as CustomEvent<string>).detail;
      if (read === "all") setUnread(0);
      setList((was) => was && { ...was, items: withRead(was.items, read) });
    };
    const onSaved = () => void refresh(true);
    document.addEventListener("visibilitychange", onSeen);
    window.addEventListener("focus", onSeen);
    window.addEventListener(READ_EVENT, onRead);
    window.addEventListener(SAVED_EVENT, onSaved);
    return () => {
      document.removeEventListener("visibilitychange", onSeen);
      window.removeEventListener("focus", onSeen);
      window.removeEventListener(READ_EVENT, onRead);
      window.removeEventListener(SAVED_EVENT, onSaved);
    };
  }, [refresh]);

  async function load() {
    setFailed(false);
    const mine = ++listTurn.current;
    const page = await fetchNotifications({ limit: IN_POPUP });
    if (mine !== listTurn.current) return;
    if (!page) return setFailed(true);
    setList({ items: page.items, now: Date.now() });
    setUnread(page.unread);
  }

  return (
    <BellView
      unread={unread}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
      items={list?.items ?? null}
      now={list?.now ?? 0}
      onRetry={failed ? () => void load() : undefined}
      onOpenItem={(item) => {
        reportXp("notification_open", { push: item.id });
        if (item.read) return;
        setUnread((n) => Math.max(0, n - 1));
        void markRead(item.id);
      }}
      onMarkAll={() =>
        void markRead("all").then((ok) => {
          if (!ok) toast.error("Could not mark them as read.");
        })
      }
      current={pathname === "/notifications"}
    />
  );
}
