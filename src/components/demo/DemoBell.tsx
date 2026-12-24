"use client";

// The bell of the example: the app's own look over made-up notifications. Reading
// them lasts until the page is loaded again, and nothing is asked of the server.
import { useState } from "react";

import { BellView } from "@/components/notifications/BellView";
import { withRead } from "@/lib/notifications/rules";
import type { NotificationItem } from "@/lib/notifications/types";

import { demoNotifications, DEMO_UNREAD } from "./demo-notifications";
import { useDemo } from "./DemoProvider";

export function DemoBell() {
  const demo = useDemo();
  const [open, setOpen] = useState(false);
  // Made when it is first opened: the times count from then.
  const [list, setList] = useState<{ items: NotificationItem[]; now: number } | null>(null);
  const read = (what: string) => setList((was) => was && { ...was, items: withRead(was.items, what) });

  return (
    <BellView
      unread={list ? list.items.filter((i) => !i.read).length : DEMO_UNREAD}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !list) {
          const now = Date.now();
          setList({ items: demoNotifications(now), now });
        }
      }}
      items={list?.items ?? null}
      now={list?.now ?? 0}
      onOpenItem={(item) => read(item.id)}
      onMarkAll={() => read("all")}
      onAsk={demo?.ask}
    />
  );
}
