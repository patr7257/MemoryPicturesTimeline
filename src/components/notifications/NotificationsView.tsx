"use client";

// Every notification, newest first, in groups by age.
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, CheckCheck, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fetchNotifications, markRead, READ_EVENT } from "@/lib/notifications/client";
import { PER_PAGE, withRead } from "@/lib/notifications/rules";
import { groupByAge } from "@/lib/notifications/time";
import type { NotificationPage } from "@/lib/notifications/types";
import { reportXp } from "@/lib/passport/report";
import { toast } from "@/lib/toast";

import { NotificationRow } from "./NotificationRow";

// now: the server's clock when it built the page, so both write the same words.
export function NotificationsView({ first, now }: { first: NotificationPage; now: number }) {
  const [page, setPage] = useState(first);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [busy, setBusy] = useState(false);

  // Also when it was read from the bell.
  useEffect(() => {
    const onRead = (e: Event) => {
      const read = (e as CustomEvent<string>).detail;
      setPage((was) => {
        const items = withRead(was.items, read);
        const left = items.filter((i) => !i.read).length - was.items.filter((i) => !i.read).length;
        return { ...was, items, unread: read === "all" ? 0 : was.unread + left };
      });
    };
    window.addEventListener(READ_EVENT, onRead);
    return () => window.removeEventListener(READ_EVENT, onRead);
  }, []);

  async function load(unread: boolean, more: boolean) {
    setBusy(true);
    const next = await fetchNotifications({ limit: PER_PAGE, unread, after: more ? page.items.at(-1) : undefined });
    setBusy(false);
    if (!next) return void toast.error("Could not load the notifications.");
    setOnlyUnread(unread);
    setPage((was) => (more ? { ...next, items: [...was.items, ...next.items] } : next));
  }

  async function read(what: string) {
    if (!(await markRead(what))) toast.error("Could not mark it as read.");
  }

  const shown = onlyUnread ? page.items.filter((i) => !i.read) : page.items;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pb-6">
        <div role="group" aria-label="Show" className="flex w-full sm:w-auto">
          {[false, true].map((unread) => (
            <Button
              key={String(unread)}
              type="button"
              variant={onlyUnread === unread ? "default" : "outline"}
              aria-pressed={onlyUnread === unread}
              disabled={busy}
              className="h-11 flex-1 px-4 text-sm sm:flex-none md:pointer-fine:h-9"
              onClick={() => {
                if (onlyUnread !== unread) void load(unread, false);
              }}
            >
              {unread ? `Unread${page.unread > 0 ? ` (${page.unread})` : ""}` : "All"}
            </Button>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          className="h-11 px-3 text-sm md:pointer-fine:h-9"
          disabled={page.unread === 0}
          onClick={() => void read("all")}
        >
          <CheckCheck aria-hidden /> Mark all as read
        </Button>
        <Button
          variant="ghost"
          nativeButton={false}
          className="ml-auto h-11 px-3 text-sm md:pointer-fine:h-9"
          render={<Link href="/settings/notifications" />}
        >
          <Settings aria-hidden /> Settings
        </Button>
      </div>

      {shown.length === 0 && !page.more && (
        <p className="rounded-xl bg-card px-6 py-12 text-center text-muted-foreground shadow-[0_2px_10px_var(--paper-shadow)]">
          {onlyUnread ? "You have read everything." : "All quiet. New photos, notes and memories will show up here."}
        </p>
      )}

      <div className="space-y-8">
        {groupByAge(shown, now).map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h2 className="pb-2 text-sm font-bold text-muted-foreground">{group.label}</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-xl bg-card shadow-[0_2px_10px_var(--paper-shadow)]">
              {group.items.map((item) => (
                <li key={item.id} data-inset-focus className="flex items-stretch">
                  <NotificationRow
                    item={item}
                    now={now}
                    onOpen={(opened) => {
                      reportXp("notification_open", { push: opened.id });
                      if (!opened.read) void markRead(opened.id);
                    }}
                  />
                  {!item.read && (
                    <button
                      type="button"
                      aria-label={`Mark as read: ${item.title}`}
                      title="Mark as read"
                      onClick={() => void read(item.id)}
                      className="grid w-12 shrink-0 place-items-center border-l border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Check aria-hidden className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {page.more && (
        <div className="flex justify-center pt-8">
          <Button type="button" variant="outline" className="h-11 px-6 text-sm" disabled={busy} onClick={() => void load(onlyUnread, true)}>
            {busy ? "Loading..." : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
}
