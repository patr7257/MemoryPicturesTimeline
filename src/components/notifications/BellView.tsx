"use client";

// The bell and what opens from it: a popup under it on a computer, a sheet from the
// bottom on a phone. It only draws. NotificationBell feeds it in the app and
// DemoBell in the example, so nothing here may ask the server.
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { Bell, CheckCheck, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ResponsiveDialog, useIsDesktop } from "@/components/vacations/ResponsiveDialog";
import type { NotificationItem } from "@/lib/notifications/types";
import { cn } from "@/lib/utils";

import { NotificationRow } from "./NotificationRow";

type Props = {
  unread: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Null while they are being loaded.
  items: readonly NotificationItem[] | null;
  now: number;
  // Set when loading failed: tries again.
  onRetry?: () => void;
  onOpenItem: (item: NotificationItem) => void;
  onMarkAll: () => void;
  // In the example: the settings and the full page need an account.
  onAsk?: () => void;
  // The page of all notifications is the one being shown.
  current?: boolean;
};

export function BellView({ current = false, ...props }: Props) {
  const { unread, open, onOpenChange } = props;
  const desktop = useIsDesktop();
  const trigger = (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      title="Notifications"
      aria-current={current ? "page" : undefined}
      onClick={desktop ? undefined : () => onOpenChange(true)}
      className={cn(
        "relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center transition-colors hover:bg-muted md:pointer-fine:h-9 md:pointer-fine:min-w-9",
        current && "bg-muted",
      )}
    >
      <Bell aria-hidden className="size-5.5" />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[11px] leading-none font-bold text-primary-foreground ring-2 ring-background md:pointer-fine:-top-0.5 md:pointer-fine:-right-0.5"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );

  if (!desktop) {
    return (
      <>
        {trigger}
        <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Notifications">
          <div className="-mx-4">
            <Panel {...props} />
          </div>
        </ResponsiveDialog>
      </>
    );
  }
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger render={trigger} />
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={4} className="z-50">
          <Popover.Popup
            data-inset-focus
            className="flex max-h-(--available-height) w-96 flex-col overflow-y-auto overscroll-contain bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-150 outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none"
          >
            <Popover.Title className="px-4 pt-3 font-hand text-2xl leading-none font-normal">Notifications</Popover.Title>
            <Panel {...props} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

const TOOL = "h-11 gap-2 px-2 text-sm md:pointer-fine:h-9";

function Panel({ unread, onOpenChange, items, now, onRetry, onOpenItem, onMarkAll, onAsk }: Props) {
  const close = () => onOpenChange(false);
  const ask = () => {
    close();
    onAsk?.();
  };
  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-border px-2 pb-1">
        <Button type="button" variant="ghost" className={TOOL} disabled={unread === 0} onClick={onMarkAll}>
          <CheckCheck aria-hidden /> Mark all as read
        </Button>
        {onAsk ? (
          <Button type="button" variant="ghost" className={TOOL} aria-label="Notification settings" title="Settings" onClick={ask}>
            <Settings aria-hidden />
          </Button>
        ) : (
          <Button
            variant="ghost"
            nativeButton={false}
            className={TOOL}
            aria-label="Notification settings"
            title="Settings"
            render={<Link href="/settings/notifications" onClick={close} />}
          >
            <Settings aria-hidden />
          </Button>
        )}
      </div>

      {items && items.length > 0 ? (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex">
              <NotificationRow
                item={item}
                now={now}
                onOpen={(opened) => {
                  close();
                  onOpenItem(opened);
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div role="status" className="px-6 py-10 text-center text-sm text-muted-foreground">
          {items ? (
            "All quiet. New photos, notes and memories will show up here."
          ) : onRetry ? (
            <>
              <p>The notifications could not be loaded.</p>
              <Button type="button" variant="outline" className="mt-3 h-11 px-4 text-sm md:pointer-fine:h-9" onClick={onRetry}>
                Try again
              </Button>
            </>
          ) : (
            "Loading..."
          )}
        </div>
      )}

      <div className="border-t border-border">
        {onAsk ? (
          <button type="button" className={ALL} onClick={ask}>
            View all notifications
          </button>
        ) : (
          <Link href="/notifications" onClick={close} className={ALL}>
            View all notifications
          </Link>
        )}
      </div>
    </>
  );
}

const ALL = "flex min-h-12 w-full items-center justify-center px-4 text-sm font-semibold text-primary hover:bg-muted";
