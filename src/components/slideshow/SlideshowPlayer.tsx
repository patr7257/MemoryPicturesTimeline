"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "motion/react";
import {
  Info,
  Lock,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";

import { InfoStrip } from "@/components/slideshow/InfoStrip";
import {
  DRIFT_KEYFRAMES,
  FadeTransition,
  loadProjectorStage,
  type SlideTransitionProps,
} from "@/components/slideshow/transitions";
import { VacationStage } from "@/components/slideshow/VacationStage";
import { Button } from "@/components/ui/button";
import { nextStop } from "@/lib/focus-loop";
import { imgUrl } from "@/lib/img-url";
import { useXpEvent } from "@/lib/passport/report";
import {
  stepIndex,
  tripCountOf,
  type SlideshowPhoto,
  type SlideshowSettings,
  type VacationScreen,
} from "@/lib/slideshow";

const CONTROLS_HIDE_MS = 3000;
const SWIPE_PX = 50;

const iconButton =
  "size-11 text-white hover:bg-white/15 hover:text-white focus-visible:ring-white/70 [&_svg:not([class*='size-'])]:size-5";

type WakeLockSentinelLike = { release: () => Promise<void> };

const NO_PHOTOS: SlideshowPhoto[] = [];

type SlideshowPlayerProps = {
  settings: SlideshowSettings;
  onExit: () => void;
  // Given when dates and notes need a plan: what their button does instead.
  onInfoLocked?: () => void;
} & (
  | { photos: SlideshowPhoto[]; screens?: undefined }
  | { screens: VacationScreen[]; photos?: undefined }
);

// Full-window dark stage. `photos` (photo slideshow) or `screens` (vacation
// slideshow) is already in the order to play (the launcher shuffles in its
// click handler). Owns timing, controls, keyboard, swipe, wake lock and
// fullscreen for both kinds; each slide is a photo or a screen. What is on
// screen is delegated to one persistent stage (see transitions.tsx): for
// photos the 3D projector by default, the plain fade when the style is Simple,
// reduced motion is on, WebGL is unavailable, or the projector chunk fails to
// load; for screens always VacationStage (never the projector).
export function SlideshowPlayer(props: SlideshowPlayerProps) {
  const { settings, onExit, onInfoLocked } = props;
  const photos = props.photos ?? NO_PHOTOS;
  const screens = props.screens ?? null;
  const isVacation = screens !== null;
  // One id per slide: the photo id, or the screen key.
  const slideIds = screens ? screens.map((s) => s.key) : photos.map((p) => p.id);
  const reducedMotion = useReducedMotion() ?? false;
  const holdMs = (isVacation ? settings.screenSeconds : settings.seconds) * 1000;
  const showTripTitle = tripCountOf(photos) > 1;

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [playing, setPlaying] = useState(true);
  const [ended, setEnded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  // Vacation slideshow: every screen key that has reported loaded, for this
  // list of screens (`of`). A screen still fading out is re-used when the
  // viewer goes back to it and never reports again, so "loaded" must not
  // depend on the last report alone.
  const [loadedScreens, setLoadedScreens] = useState<{
    of: VacationScreen[] | null;
    keys: ReadonlySet<string>;
  }>({ of: null, keys: new Set() });
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activity, setActivity] = useState(0);
  const [infoOn, setInfoOn] = useState(settings.showInfo);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [Projector, setProjector] = useState<ComponentType<SlideTransitionProps> | null>(null);
  const [projectorFailed, setProjectorFailed] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const lastBump = useRef(0);
  const preloaded = useRef<HTMLImageElement | null>(null);

  const photo = photos[index];
  const screen = screens?.[index];
  const wantProjector =
    !isVacation && settings.style === "projector" && !reducedMotion && !projectorFailed;
  // Blank (black) until the projector chunk arrives; the fade needs no wait.
  const Stage = wantProjector ? Projector : FadeTransition;
  let nextPhoto: SlideshowPhoto | null = null;
  for (let i = index + 1; i < photos.length; i++) {
    if (!failed.has(photos[i].id)) {
      nextPhoto = photos[i];
      break;
    }
  }
  const loaded = isVacation
    ? loadedScreens.of === screens && loadedScreens.keys.has(slideIds[index])
    : loadedId === slideIds[index];

  function screenLoaded(key: string) {
    setLoadedScreens((prev) => ({
      of: screens,
      keys: prev.of === screens ? new Set(prev.keys).add(key) : new Set([key]),
    }));
  }
  const running = playing && !ended && loaded;
  useXpEvent("slideshow_finished", { when: ended });

  function go(dir: 1 | -1, alsoFailed?: string) {
    const skip = new Set<number>();
    slideIds.forEach((id, i) => {
      if (failed.has(id) || id === alsoFailed) skip.add(i);
    });
    const step = stepIndex(index, dir, slideIds.length, skip);
    if (alsoFailed) setFailed((prev) => new Set(prev).add(alsoFailed));
    if (step.kind === "end") {
      setEnded(true);
      return;
    }
    if (step.kind === "go") {
      setDirection(dir);
      setIndex(step.index);
      setElapsed(0);
    }
  }

  function replay() {
    setEnded(false);
    setIndex(0);
    setDirection(1);
    setElapsed(0);
    setPlaying(true);
    // The slides mount again and report loaded again: start from nothing, so
    // a show of one slide does not start its timer before the images load.
    setLoadedId(null);
    setLoadedScreens({ of: null, keys: new Set() });
  }

  function bump() {
    setControlsVisible(true);
    setActivity((n) => n + 1);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen is optional.
    }
  }

  function exit() {
    try {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    } catch {
      // Ignore.
    }
    onExit();
  }

  // Fetch the projector (three.js) only when it will be used.
  useEffect(() => {
    if (!wantProjector || Projector) return;
    let off = false;
    loadProjectorStage().then(
      (component) => {
        if (!off) setProjector(() => component);
      },
      () => {
        if (!off) setProjectorFailed(true);
      },
    );
    return () => {
      off = true;
    };
  }, [wantProjector, Projector]);

  // Hold timer: counts only while the photo is on screen, playing and the tab
  // is visible, so pause and a hidden tab freeze the countdown.
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      setElapsed((e) => e + delta);
    }, 100);
    return () => clearInterval(t);
  }, [running]);

  const advanceWhenDone = useEffectEvent(() => go(1));
  useEffect(() => {
    if (running && elapsed >= holdMs) advanceWhenDone();
  }, [running, elapsed, holdMs]);

  // Preload the next playable photo so the cross-fade never shows a blank.
  useEffect(() => {
    for (let i = index + 1; i < photos.length; i++) {
      const next = photos[i];
      if (failed.has(next.id)) continue;
      const img = new Image();
      img.onerror = () => setFailed((prev) => new Set(prev).add(next.id));
      img.src = imgUrl(next.id, 1200);
      preloaded.current = img;
      return () => {
        img.onerror = null;
      };
    }
  }, [index, photos, failed]);

  // Vacation slideshow: preload every photo of the next playable screen so
  // the fade never shows empty tiles. A photo that fails here is handled by
  // the stage when its screen comes up.
  const preloadedScreen = useRef<HTMLImageElement[]>([]);
  const currentScreenKey = useRef<string | undefined>(undefined);
  useEffect(() => {
    currentScreenKey.current = screen?.key;
  }, [screen?.key]);
  useEffect(() => {
    if (!screens) return;
    for (let i = index + 1; i < screens.length; i++) {
      const next = screens[i];
      if (failed.has(next.key)) continue;
      preloadedScreen.current = next.photos.flatMap((p) =>
        ([400, 1200] as const).map((size) => {
          const img = new Image();
          img.src = imgUrl(p.id, size);
          return img;
        }),
      );
      return;
    }
  }, [index, screens, failed]);

  // Pause when the tab is hidden.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Keep the screen awake while playing (best effort).
  useEffect(() => {
    if (!playing || ended) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const wl = (navigator as Navigator & {
          wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> };
        }).wakeLock;
        if (!wl || document.hidden) return;
        const s = await wl.request("screen");
        if (cancelled) void s.release().catch(() => {});
        else sentinel = s;
      } catch {
        // Not supported or denied: the show works without it.
      }
    };
    void acquire();
    const onVisible = () => {
      if (!document.hidden && !sentinel) void acquire();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, [playing, ended]);

  // Fullscreen availability and state.
  useEffect(() => {
    const sync = () => {
      // iPhone Safari and the installed iPhone app have no element fullscreen:
      // no button there, the full-window stage is the best that platform allows.
      setCanFullscreen(
        !!document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function",
      );
      setIsFullscreen(!!document.fullscreenElement);
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      try {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      } catch {
        // Ignore.
      }
    };
  }, []);

  // Lock page scroll behind the stage; focus the stage for keyboard use, and
  // give focus back to the button that started the show.
  useEffect(() => {
    const prev = document.body.style.overflow;
    const opener = document.activeElement;
    document.body.style.overflow = "hidden";
    stageRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  // Auto-hide the controls while playing.
  useEffect(() => {
    if (!playing || ended || !controlsVisible) return;
    const t = setTimeout(() => {
      // A hidden control cannot keep focus; the stage takes it.
      if (stageRef.current?.contains(document.activeElement)) stageRef.current.focus();
      setControlsVisible(false);
    }, CONTROLS_HIDE_MS);
    return () => clearTimeout(t);
  }, [playing, ended, controlsVisible, activity]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = (e.target as HTMLElement | null)?.closest?.("button, input, [role=slider]");
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        exit();
        return;
      case "Tab": {
        // Focus stays in the player; the page behind is covered. The first Tab
        // brings hidden controls back, the next one moves into them.
        e.preventDefault();
        const stops = [...(stageRef.current?.querySelectorAll<HTMLElement>("button") ?? [])].filter(
          (b) => !b.closest("[inert]"),
        );
        const at = stops.indexOf(document.activeElement as HTMLElement);
        stops[nextStop(stops.length, at, e.shiftKey)]?.focus();
        break;
      }
      case " ":
        if (onControl) return;
        e.preventDefault();
        if (ended) replay();
        else setPlaying((p) => !p);
        break;
      case "ArrowRight":
        e.preventDefault();
        if (!ended) go(1);
        break;
      case "ArrowLeft":
        e.preventDefault();
        if (ended) {
          setEnded(false);
          setElapsed(0);
        } else go(-1);
        break;
      case "f":
      case "F":
        e.preventDefault();
        void toggleFullscreen();
        break;
      default:
        return;
    }
    bump();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onPointerDown(e: ReactPointerEvent) {
    gesture.current = (e.target as HTMLElement).closest("button")
      ? null
      : { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: ReactPointerEvent) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || ended) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      go(dx < 0 ? 1 : -1);
    }
    bump();
  }
  function onPointerMove() {
    const now = performance.now();
    if (now - lastBump.current < 400) return;
    lastBump.current = now;
    bump();
  }

  if (typeof document === "undefined") return null;

  const remaining = Math.max(0, Math.ceil((holdMs - elapsed) / 1000));
  const progress = loaded ? Math.min(1, elapsed / holdMs) : 0;

  return createPortal(
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-label="Slideshow"
      tabIndex={-1}
      className={
        "fixed inset-0 z-[60] touch-none overflow-hidden overscroll-none bg-black text-white outline-none select-none [--focus:white]" +
        (controlsVisible || !playing ? "" : " cursor-none")
      }
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerMove={onPointerMove}
      onPointerCancel={() => (gesture.current = null)}
    >
      <style>{DRIFT_KEYFRAMES}</style>

      {!ended && photo && (
        <>
          {Stage && (
            <Stage
              photo={photo}
              nextPhoto={nextPhoto}
              direction={direction}
              holdMs={holdMs}
              playing={running}
              reducedMotion={reducedMotion}
              onLoaded={setLoadedId}
              onFailed={(id) => id === photo.id && go(1, id)}
              onUnavailable={() => setProjectorFailed(true)}
            />
          )}
          {infoOn && <InfoStrip photo={photo} showTripTitle={showTripTitle} lift={controlsVisible} />}
        </>
      )}

      {!ended && screen && (
        <VacationStage
          screen={screen}
          reducedMotion={reducedMotion}
          // A screen still fading out keeps its old callbacks: only the
          // screen on show may skip ahead. Any screen may record that it
          // loaded; the timer runs only when the screen on show is recorded.
          onLoaded={screenLoaded}
          onFailed={(key) => key === currentScreenKey.current && go(1, key)}
        />
      )}

      {/* Time left on this photo. */}
      <div className="absolute inset-x-0 top-0 h-1 bg-white/15" aria-hidden>
        <div
          className="h-full origin-left bg-white/80"
          style={{ transform: `scaleX(${ended ? 1 : progress})` }}
        />
      </div>

      {/* Top bar. */}
      <div
        inert={!controlsVisible && !ended}
        className={
          "absolute inset-x-0 top-1 flex items-center justify-between pt-[env(safe-area-inset-top)] pr-[max(0.5rem,env(safe-area-inset-right))] pb-6 pl-[max(0.5rem,env(safe-area-inset-left))] transition-opacity duration-300 " +
          // The vacation stage is black up here, and sideways its title sits in this row.
          (isVacation ? "" : "bg-gradient-to-b from-black/70 to-transparent ") +
          (controlsVisible || ended ? "opacity-100" : "pointer-events-none opacity-0")
        }
      >
        <p className="px-2 text-sm tabular-nums" aria-live="off">
          {isVacation
            ? ended
              ? `${slideIds.length} screens`
              : `${index + 1} / ${slideIds.length}`
            : ended
              ? `${photos.length} photos`
              : `${index + 1} / ${photos.length}`}
          {!ended && (
            <span className="ml-2 text-white/70">{playing ? `${remaining}s` : "paused"}</span>
          )}
        </p>
        <div className="flex items-center">
          {!isVacation && (
            <Button
              variant="ghost"
              size="icon"
              className={iconButton}
              aria-label={onInfoLocked ? "Dates and notes, locked" : infoOn ? "Hide dates and notes" : "Show dates and notes"}
              aria-pressed={onInfoLocked ? undefined : infoOn}
              onClick={onInfoLocked ?? (() => setInfoOn((v) => !v))}
            >
              {onInfoLocked ? <Lock /> : <Info />}
            </Button>
          )}
          {canFullscreen && (
            <Button
              variant="ghost"
              size="icon"
              className={iconButton}
              aria-label={isFullscreen ? "Leave fullscreen" : "Fullscreen"}
              onClick={() => void toggleFullscreen()}
            >
              {isFullscreen ? <Minimize /> : <Maximize />}
            </Button>
          )}
          <Button variant="ghost" size="icon" className={iconButton} aria-label="Exit slideshow" onClick={exit}>
            <X />
          </Button>
        </div>
      </div>

      {/* Bottom controls. */}
      {!ended && (
        <div
          inert={!controlsVisible}
          className={
            "absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-opacity duration-300 " +
            (controlsVisible ? "opacity-100" : "pointer-events-none opacity-0")
          }
        >
          <Button
            variant="ghost"
            size="icon"
            className={iconButton}
            aria-label={isVacation ? "Previous screen" : "Previous photo"}
            onClick={() => go(-1)}
          >
            <SkipBack />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={iconButton + " size-12 rounded-full bg-white/15"}
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause /> : <Play />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={iconButton}
            aria-label={isVacation ? "Next screen" : "Next photo"}
            onClick={() => go(1)}
          >
            <SkipForward />
          </Button>
        </div>
      )}

      {/* Closing card: never loops silently. */}
      {ended && (
        <div className="absolute inset-0 grid place-items-center bg-black/85 px-6 text-center">
          <div className="space-y-5">
            <p className="font-hand text-4xl">
              {isVacation ? "That was the last vacation" : "That was the last photo"}
            </p>
            <p className="text-sm text-white/70">
              {isVacation
                ? `${slideIds.length - failed.size} of ${slideIds.length} screens shown`
                : `${photos.length - failed.size} of ${photos.length} photos shown`}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button className="h-11 px-5 text-sm" autoFocus onClick={replay}>
                <RotateCcw data-icon="inline-start" /> Replay
              </Button>
              <Button variant="outline" className="h-11 px-5 text-sm text-foreground" onClick={exit}>
                Exit
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
