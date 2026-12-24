"use client";

// One notification: the whole row is the link. Unread is a dot, a heavier title and
// a word for screen readers, never colour alone.
import Link from "next/link";
import type { Route } from "next";
import { CalendarHeart, Images, MessageSquare, Plane, Share2, Stamp, UserPlus, type LucideIcon } from "lucide-react";

import { timeAgo } from "@/lib/notifications/time";
import type { NotificationItem } from "@/lib/notifications/types";
import type { NotificationType } from "@/lib/push/registry";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationType, LucideIcon> = {
  photos_added: Images,
  trip_created: Plane,
  trip_shared: Share2,
  note_added: MessageSquare,
  family_joined: UserPlus,
  passport: Stamp,
  on_this_day: CalendarHeart,
};

export function NotificationRow({
  item,
  now,
  onOpen,
  className,
}: {
  item: NotificationItem;
  now: number;
  onOpen: (item: NotificationItem) => void;
  className?: string;
}) {
  const Icon = ICONS[item.type];
  return (
    <Link
      href={item.href as Route}
      onClick={() => onOpen(item)}
      className={cn("flex min-h-14 min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left hover:bg-muted", className)}
    >
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm", item.read ? "font-medium" : "font-bold")}>
          {!item.read && <span className="sr-only">Unread: </span>}
          {item.title}
        </span>
        <span className="line-clamp-2 text-sm break-words text-muted-foreground">{item.text}</span>
        <time dateTime={new Date(item.at).toISOString()} className="mt-0.5 block text-xs text-muted-foreground">
          {timeAgo(item.at, now)}
        </time>
      </span>
      <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", !item.read && "bg-primary")} />
    </Link>
  );
}
