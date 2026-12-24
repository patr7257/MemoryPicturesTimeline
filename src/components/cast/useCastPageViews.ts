"use client";

// The two views that need more than an id: the timeline card in the middle of
// the screen, and an opened photo.
import { useEffect, useState, type RefObject } from "react";

import { useCast, useCastView } from "@/components/cast/CastProvider";
import { useLocked } from "@/components/upgrade/UpgradeProvider";
import type { CastView } from "@/lib/cast/protocol";
import { nearestToMiddle, timelineView } from "@/lib/cast/remote-core";
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, parseSettings } from "@/lib/slideshow";

const SETTLE_MS = 300;

// Cards carry data-trip-id; `ids` is the list in the order shown, memoized.
export function useTimelineCastView(container: RefObject<HTMLElement | null>, ids: readonly string[]) {
  const connected = useCast()?.snapshot.sender.connected ?? false;
  const [view, setView] = useState<CastView | null>(null);

  useEffect(() => {
    if (!connected) return;
    let timer = 0;
    function measure() {
      const cards = Array.from(
        container.current?.querySelectorAll<HTMLElement>("[data-trip-id]") ?? [],
        (el) => {
          const { top, bottom } = el.getBoundingClientRect();
          return { id: el.dataset.tripId ?? "", top, bottom };
        },
      );
      setView(timelineView(ids, nearestToMiddle(cards, window.innerHeight / 2)));
    }
    function settle() {
      window.clearTimeout(timer);
      timer = window.setTimeout(measure, SETTLE_MS);
    }
    settle();
    window.addEventListener("scroll", settle, { passive: true });
    window.addEventListener("resize", settle);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", settle);
      window.removeEventListener("resize", settle);
    };
  }, [connected, container, ids]);

  useCastView(connected ? view : null);
}

// The "show info" choice from the slideshow settings decides the notes.
function savedShowInfo(): boolean {
  try {
    return parseSettings(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).showInfo;
  } catch {
    return DEFAULT_SETTINGS.showInfo;
  }
}

export function usePhotoCastView(photoId: string | null) {
  const connected = useCast()?.snapshot.sender.connected ?? false;
  const locked = useLocked("slideshow_own_way") !== null;
  useCastView(
    connected && photoId ? { kind: "photo", photoId, showInfo: !locked && savedShowInfo() } : null,
  );
}
