"use client";

// Casting for every signed-in page: finds the sender (browser or iPhone app),
// keeps the session, and collects what the current page shows. The decisions
// are in src/lib/cast/remote-core.ts. Where casting is impossible useCast() is
// null; the menu item (useCastMenu) is always there and then says what to use.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ERROR_TOAST_MS, toast } from "@/lib/toast";

import { CastHelp } from "@/components/cast/CastHelp";
import { CastRemote } from "@/components/cast/CastRemote";
import { isAppShell } from "@/lib/app-shell";
import { createAppSender, type CastBridge } from "@/lib/cast/app-sender";
import { createBrowserSender, type CastWindow } from "@/lib/cast/browser-sender";
import type { CastControl, CastPassResponse, CastShow, CastView } from "@/lib/cast/protocol";
import {
  browserCanCast,
  createCastSession,
  pickView,
  type CastSession,
  type CastSnapshot,
  type ViewEntry,
} from "@/lib/cast/remote-core";
import type { CastPlatform, CastSender } from "@/lib/cast/sender";
import { useXpEvent } from "@/lib/passport/report";

export type CastApi = {
  platform: CastPlatform;
  snapshot: CastSnapshot;
  connecting: boolean;
  connect(): void;
  stop(): void;
  takeOver(): void;
  play(show: CastShow): void;
  control(action: CastControl): void;
  openRemote(): void;
};

type Register = (id: string, view: CastView | null) => void;

const ApiContext = createContext<CastApi | null>(null);
const ViewContext = createContext<Register | null>(null);
const MenuContext = createContext<() => void>(() => {});

export const useCast = () => useContext(ApiContext);

// "Cast to TV" in the menus: the remote while casting, else the device picker,
// else why it cannot be done here.
export const useCastMenu = () => useContext(MenuContext);

// What the current page shows on the TV. Pages without a view leave it alone.
export function useCastView(view: CastView | null) {
  const register = useContext(ViewContext);
  const id = useId();
  const key = view ? JSON.stringify(view) : null;
  useEffect(() => {
    register?.(id, key ? (JSON.parse(key) as CastView) : null);
  }, [register, id, key]);
  useEffect(() => () => register?.(id, null), [register, id]);
}

export const PROBLEMS: Record<NonNullable<CastSnapshot["problem"]>, string> = {
  pass: "Could not reach Vacation Timeline to start casting. Trying again.",
  not_found: "The TV could not open that. It may no longer be shared with you.",
  load_failed: "The TV could not load that. Check its internet connection.",
  send: "The TV did not get that. Try again.",
  taken_over: "Someone else is using the TV. Choose Take over first.",
  away: "The TV is no longer showing Vacation Timeline. To start again, press Stop casting and then Cast to TV.",
  lost: "No longer connected to the TV. Choose Cast to TV to connect again.",
};

async function fetchPass(): Promise<CastPassResponse> {
  const res = await fetch("/api/cast/pass", { method: "POST" });
  if (!res.ok) throw new Error(`cast pass ${res.status}`);
  return (await res.json()) as CastPassResponse;
}

// One per page load: Google's framework and the app's plugin are set up once.
let senderPromise: Promise<CastSender | null> | null = null;

function findSender(): Promise<CastSender | null> {
  senderPromise ??= (async () => {
    if (isAppShell(window as never)) {
      return createAppSender((window as unknown as { Capacitor?: CastBridge }).Capacitor);
    }
    if (!browserCanCast(navigator.userAgent)) return null;
    return createBrowserSender(window as unknown as CastWindow);
  })().catch(() => null);
  return senderPromise;
}

const TICK_MS = 5_000;
const none = () => () => {};

export function CastProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<{ session: CastSession; sender: CastSender } | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const views = useRef(new Map<string, CastView>());
  const sessionRef = useRef<CastSession | null>(null);

  const currentView = useCallback(() => {
    const entries: ViewEntry[] = Array.from(views.current, ([id, view]) => ({ id, view }));
    return pickView(entries);
  }, []);
  const register = useCallback<Register>(
    (id, view) => {
      if (view) views.current.set(id, view);
      else if (!views.current.delete(id)) return;
      sessionRef.current?.setView(currentView());
    },
    [currentView],
  );

  useEffect(() => {
    let gone = false;
    let cleanup = () => {};
    void findSender().then((sender) => {
      if (!sender || gone) return;
      const session = createCastSession({ sender, fetchPass, now: Date.now });
      sessionRef.current = session;
      session.setView(currentView());
      const offState = sender.subscribeState(session.setSender);
      const offMessage = sender.subscribeMessage(session.receive);
      const timer = window.setInterval(
        () => session.tick(document.visibilityState === "visible"),
        TICK_MS,
      );
      const visible = () => {
        if (document.visibilityState === "visible") session.refresh();
      };
      document.addEventListener("visibilitychange", visible);
      cleanup = () => {
        offState();
        offMessage();
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", visible);
        sessionRef.current = null;
      };
      setActive({ session, sender });
    });
    return () => {
      gone = true;
      cleanup();
      setActive(null);
    };
  }, [currentView]);

  const snapshot = useSyncExternalStore(
    active?.session.subscribe ?? none,
    () => active?.session.getSnapshot() ?? null,
    () => null,
  );

  useXpEvent("cast_connected", { when: snapshot?.sender.connected === true });
  useXpEvent("slideshow_finished", { when: snapshot?.tv?.show?.ended === true });

  // A slideshow found on (re)connecting opens the remote, once.
  const hasShow = !!snapshot?.tv?.show;
  const [seenShow, setSeenShow] = useState(false);
  if (hasShow !== seenShow) {
    setSeenShow(hasShow);
    if (hasShow) setRemoteOpen(true);
  }

  if (snapshot?.takenOver && remoteOpen) setRemoteOpen(false);

  const problem = snapshot?.problem ?? null;
  const detail = snapshot?.detail ?? null;
  const connected = snapshot?.sender.connected ?? false;
  const saidAway = useRef(false);
  useEffect(() => {
    // The options are all given each time: a toast with the same id keeps the
    // ones it had.
    if (problem) {
      const away = problem === "away";
      const lost = problem === "lost";
      saidAway.current = away;
      // Lost is no error: the TV also closes by itself after a show.
      (lost ? toast.warning : toast.error)(PROBLEMS[problem], {
        id: "cast",
        // Away stays until a tap: the phone may be lying on the table.
        duration: away ? Infinity : ERROR_TOAST_MS,
        description: away || lost ? detail : undefined,
      });
    } else if (saidAway.current && connected) {
      saidAway.current = false;
      toast.success("Connected to the TV again.", {
        id: "cast",
        duration: 4_000,
        description: undefined,
      });
    }
  }, [problem, detail, connected]);

  const api = useMemo<CastApi | null>(() => {
    if (!active || !snapshot) return null;
    const { session, sender } = active;
    return {
      platform: sender.platform,
      snapshot,
      connecting,
      connect() {
        setConnecting(true);
        session.setPicking(true);
        sender
          .requestSession()
          .then((result) => {
            if (result !== "connected") session.setPicking(false);
            if (result === "no_devices") setHelpOpen(true);
          })
          .catch(() => {
            session.setPicking(false);
            toast.error("Could not connect to the TV. Try again.", { id: "cast" });
          })
          .finally(() => setConnecting(false));
      },
      stop() {
        setRemoteOpen(false);
        void session.stop();
      },
      takeOver: session.takeOver,
      play(show) {
        session.play(show);
        setRemoteOpen(true);
      },
      control: session.control,
      openRemote: () => setRemoteOpen(true),
    };
  }, [active, snapshot, connecting]);

  const openFromMenu = useCallback(() => {
    if (!api) setHelpOpen(true);
    else if (api.snapshot.sender.connected) api.openRemote();
    else api.connect();
  }, [api]);

  return (
    <ViewContext.Provider value={register}>
      <ApiContext.Provider value={api}>
        <MenuContext.Provider value={openFromMenu}>{children}</MenuContext.Provider>
        {api && (
          <CastRemote
            api={api}
            open={remoteOpen && api.snapshot.sender.connected}
            onOpenChange={setRemoteOpen}
          />
        )}
        <CastHelp platform={api?.platform ?? null} open={helpOpen} onOpenChange={setHelpOpen} />
      </ApiContext.Provider>
    </ViewContext.Provider>
  );
}
