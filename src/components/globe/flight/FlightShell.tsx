"use client";

// Everything of a flight that is not the film itself: the clock, the progress
// line, Skip, the page being opened underneath, and the cover photo that comes up
// out of the haze and settles where the vacation's page shows it. It lives outside
// the pages (FlightProvider mounts it on <body>), so it stays while one page makes
// way for the other. No three.js here: the film arrives as a promise.
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { nextPace, planFlight, progressAt, smooth, smoother, startLevel, type Pace } from "@/lib/flight-plan";
import { HOME_NAME, clamp } from "@/lib/globe-math";
import { imgUrl } from "@/lib/img-url";
import { cn } from "@/lib/utils";
import { loadLandMask } from "../land";
import type { FlightTarget } from "../types";
import { isCoarsePointer } from "../webgl";
import type { GlobeView } from "./globe-view";
import { ProgressLine, type ProgressHandle } from "./ProgressLine";
import { onMap, paintGlobe, routePath, routeView } from "./route-map";
import type { Stage } from "./stage";
import { latLngToVec, slerp } from "@/lib/globe-math";

export type FlightShellProps = {
  target: FlightTarget;
  // Null: no film on this device.
  stage: Promise<Stage> | null;
  view: GlobeView | null;
  // Less movement: the route, a moment, the page.
  quiet: boolean;
  // Opens the vacation's page under the flight. Called once.
  open: () => void;
  // Whether that page is there.
  arrived: () => boolean;
  // The flight is over: unmount.
  onDone: () => void;
};

// The drawn flight takes over when the film is not ready by then.
const WAIT_MS = 1100;
// A double tap on "Open" must not skip the flight it starts.
const TAP_SKIP_AFTER_MS = 500;
// Longest wait for a page that does not come, circling or in the haze.
const GIVE_UP_S = 10;
const DRAWN_S = 3.4;
const QUIET_S = 1.3;

type Box = { left: number; top: number; width: number; height: number };

export function FlightShell({ target, stage, view, quiet, open, arrived, onDone }: FlightShellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const filmRef = useRef<HTMLDivElement>(null);
  const hazeRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const lineRef = useRef<ProgressHandle>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const planeRef = useRef<SVGGElement>(null);
  const flownRef = useRef<SVGPathElement>(null);
  const control = useRef({ skip: () => {} });
  const calls = useRef({ open, arrived, onDone });
  const [drawn, setDrawn] = useState(quiet || !stage);
  const plan = planFlight(target);
  const map = routeView(plan);
  const to = target.place || target.title;

  useEffect(() => {
    calls.current = { open, arrived, onDone };
  });

  useEffect(() => {
    const root = rootRef.current!;
    const haze = hazeRef.current!;
    const photo = photoRef.current!;
    const flight = planFlight(target);
    const born = performance.now();
    let raf = 0;
    let over = false;
    let opened = false;
    let playing: Stage | null = null;
    let mode: "wait" | "film" | "drawn" = quiet || !stage ? "drawn" : "wait";
    let last = 0;
    let t = 0; // seconds into the flight
    let held = 0;
    let landing = -1; // seconds since the haze closed, once it has
    let skipped = false;
    let waited = 0;
    let pace: Pace = { level: 0, slow: 0, tooSlow: false };
    let seen = 0;
    let from: Box | null = null;
    let showsPhoto = false;

    const openPage = () => {
      if (opened) return;
      opened = true;
      calls.current.open();
    };
    const finish = () => {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      playing?.dispose();
      playing = null;
      calls.current.onDone();
    };
    const land = () => {
      if (landing < 0) landing = 0;
    };
    const skip = () => {
      if (landing >= 0 && opened) {
        skipped = true;
        return;
      }
      skipped = true;
      openPage();
      land();
    };
    control.current = { skip };

    // The cover: in the haze as soon as it is there, else the flight goes without.
    if (target.coverPhotoId) {
      photo.src = imgUrl(target.coverPhotoId, 1200);
      photo.decode().then(
        () => {
          showsPhoto = landing < 0.2;
        },
        () => {},
      );
    }

    const resize = () => playing?.film.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);

    stage?.then(
      (ready) => {
        if (over || mode !== "wait" || landing >= 0) {
          ready.dispose();
          return;
        }
        playing = ready;
        mode = "film";
        pace = { level: startLevel(deviceOf()), slow: 0, tooSlow: false };
        ready.film.setLevel(pace.level);
        resize();
        ready.film.setRoute(flight, view, screenColour(haze));
        last = 0;
        filmRef.current!.appendChild(ready.canvas);
      },
      () => {
        if (mode === "wait") toDrawn();
      },
    );

    function toDrawn() {
      mode = "drawn";
      last = 0;
      setDrawn(true);
    }

    // Where the cover starts in the haze: large, in the middle.
    function cover(): Box {
      const [w, h] = [window.innerWidth, window.innerHeight];
      const shape = clamp((photo.naturalWidth || 4) / (photo.naturalHeight || 3), 0.75, 1.5);
      const width = Math.min(w * 0.8, h * 0.56 * shape);
      const height = width / shape;
      return { left: (w - width) / 2, top: (h - height) / 2 - h * 0.03, width, height };
    }

    // The same photo on the vacation's page, when it is in sight there.
    function place(): Box | null {
      if (!target.coverPhotoId) return null;
      const tile = document.querySelector(`[data-photo-tile="${CSS.escape(target.coverPhotoId)}"]`);
      const r = tile?.getBoundingClientRect();
      if (!r || r.width < 8) return null;
      const inside = r.left > -r.width * 0.3 && r.right < window.innerWidth + r.width * 0.3 && r.top > 0 && r.top + r.height * 0.6 < window.innerHeight;
      return inside ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
    }

    const PHOTO_IN = 0.55;
    const GLIDE = 0.5;

    // The last part, over haze alone. Returns true when it is done.
    function arrive(dt: number): boolean {
      landing += dt;
      const there = calls.current.arrived();
      haze.style.opacity = String(smooth(0, skipped ? 0.16 : 0.3, landing));
      footRef.current!.style.opacity = String(1 - smooth(0.1, 0.4, landing));
      skipRef.current!.style.opacity = String(1 - smooth(0, 0.2, landing));
      const rise = smoother(0, PHOTO_IN, landing);
      if (showsPhoto && !skipped && !from) from = cover();
      const ready = there && landing >= (from ? PHOTO_IN : 0.2);
      if (!ready) {
        if (!there) waited += dt;
        if (from) set(photo, from, rise, 14 * (1 - rise), 0.94 + 0.06 * rise);
        return waited > GIVE_UP_S;
      }
      // The page is under the haze: the photo goes to its place, the haze lifts.
      seen += dt;
      const g = smoother(0, GLIDE, seen);
      if (from) {
        const end = place();
        const b = end ?? from;
        const mix = (k: keyof Box) => from![k] + (b[k] - from![k]) * (end ? g : 0);
        const box = { left: mix("left"), top: mix("top"), width: mix("width"), height: mix("height") };
        // It lies exactly on its twin at the end; without one it fades away.
        set(photo, box, end ? 1 - smooth(GLIDE, GLIDE + 0.18, seen) : 1 - smooth(0.1, 0.45, seen), 0, end ? 1 : 1 + 0.03 * g);
      }
      if (filmRef.current) filmRef.current.style.display = "none";
      if (mapRef.current) mapRef.current.parentElement!.style.display = "none";
      root.style.pointerEvents = "none";
      haze.style.opacity = String(1 - smooth(from ? 0.12 : 0, from ? 0.55 : 0.32, seen));
      return seen > (from ? GLIDE + 0.2 : 0.34);
    }

    function frame(now: number) {
      if (over) return;
      raf = requestAnimationFrame(frame);
      const ms = last ? now - last : 0;
      last = now;
      const dt = Math.min(0.1, ms / 1000);
      if (landing >= 0) {
        // The film goes on under the closing haze.
        if (mode === "film" && playing && !playing.lost() && haze.style.opacity !== "1") {
          t = Math.min(flight.seconds, t + dt);
          show();
        }
        if (arrive(dt)) finish();
        return;
      }
      if (mode === "wait") {
        lineRef.current?.show(progressAt(flight, 0, flight.from.lng), false);
        if (now - born > WAIT_MS) toDrawn();
        return;
      }
      if (mode === "drawn") {
        t += dt;
        const all = quiet ? QUIET_S : DRAWN_S;
        openPageAt(t, quiet ? 0 : all * 0.3);
        root.style.setProperty("--in", String(smooth(0, 0.3, t)));
        const stop = quiet ? 0 : all * 0.86;
        const share = quiet ? 1 : stop * smooth(0.2, stop, t) / stop;
        drawRoute(share);
        if (!quiet) {
          // The same numbers as in the film, at the same share of the way.
          lineRef.current?.show(progressAt(flight, timeOf(share), slerpLng(share)), false);
        }
        if (t >= all) land();
        return;
      }
      if (!playing || playing.lost()) {
        openPage();
        land();
        return;
      }
      const wasHeld = held > 0;
      if (t >= flight.hold && opened && !calls.current.arrived()) held += dt;
      else {
        if (!wasHeld || calls.current.arrived()) t += dt;
      }
      openPageAt(t, flight.open);
      if (held > GIVE_UP_S) {
        finish();
        return;
      }
      show(held > 0 && !calls.current.arrived());
      if (t >= flight.haze - 0.3) land();
      const next = nextPace(pace, ms);
      if (next.level !== pace.level) playing.film.setLevel(next.level);
      pace = next;
      if (pace.tooSlow) {
        openPage();
        land();
      }
    }

    function openPageAt(at: number, when: number) {
      if (at >= when) openPage();
    }

    function show(circling = false) {
      if (!playing) return;
      const { box, lng } = playing.film.draw(t, held);
      const { innerWidth: w, innerHeight: h } = window;
      const edge = [box.top, w - box.left - box.width, h - box.top - box.height, box.left].map((x) => `${x.toFixed(1)}px`).join(" ");
      const round = view ? (1 - smooth(0, flight.dive * 0.5, t)) * view.round : 0;
      playing.canvas.style.clipPath = t < flight.dive ? `inset(${edge} round ${round.toFixed(1)}px)` : "";
      filmRef.current!.style.opacity = "1";
      if (landing < 0) lineRef.current?.show(progressAt(flight, t, lng), circling);
    }

    function drawRoute(share: number) {
      const a = latLngToVec(flight.from.lat, flight.from.lng);
      const b = latLngToVec(flight.to.lat, flight.to.lng);
      const v = routeView(flight);
      const p = onMap(v, slerp(a, b, share));
      const q = onMap(v, slerp(a, b, Math.min(1, share + 0.02)));
      const o = onMap(v, slerp(a, b, Math.max(0, share - 0.02)));
      const angle = (Math.atan2(-(q.y - o.y), q.x - o.x) * 180) / Math.PI;
      planeRef.current?.setAttribute("transform", `translate(${50 + p.x * 50} ${50 - p.y * 50}) rotate(${angle})`);
      flownRef.current?.setAttribute("stroke-dashoffset", String(1 - share));
    }

    // The moment of the film at which this share of the way is flown.
    function timeOf(share: number): number {
      let [lo, hi] = [0, flight.seconds];
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if (progressAt(flight, mid, 0).share < share) lo = mid;
        else hi = mid;
      }
      return hi;
    }

    function slerpLng(share: number): number {
      const p = slerp(latLngToVec(flight.from.lat, flight.from.lng), latLngToVec(flight.to.lat, flight.to.lng), share);
      return (Math.atan2(-p[2], p[0]) * 180) / Math.PI;
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      skip();
    };
    // Back means back: no page is opened any more, and nothing is in the way.
    const onBack = () => finish();
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onBack);
    window.addEventListener("pagehide", onBack);
    window.addEventListener("resize", resize);
    // Frames stop in a hidden tab: the page must be there when it comes back.
    const onHide = () => {
      if (document.hidden) skip();
    };
    document.addEventListener("visibilitychange", onHide);
    skipRef.current?.focus({ preventScroll: true });
    raf = requestAnimationFrame(frame);
    return () => {
      over = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("pagehide", onBack);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onHide);
      playing?.dispose();
      playing = null;
    };
    // One flight per mount: FlightProvider mounts a new shell for each.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The drawn globe is only painted when it is needed.
  useEffect(() => {
    if (!drawn) return;
    let gone = false;
    loadLandMask().then(
      (land) => {
        if (!gone && mapRef.current) paintGlobe(mapRef.current, land, planFlight(target));
      },
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [drawn, target]);

  const born = useRef(0);
  useEffect(() => {
    born.current = performance.now();
  }, []);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Flying to ${target.title}`}
      data-flight
      onPointerDown={() => {
        if (performance.now() - born.current > TAP_SKIP_AFTER_MS) control.current.skip();
      }}
      className="fixed inset-0 z-[200] touch-none overflow-hidden select-none"
    >
      <div ref={filmRef} className="absolute inset-0 opacity-0 transition-opacity duration-200" aria-hidden />
      {drawn && (
        <div className="absolute inset-0 grid place-items-center bg-background" style={{ opacity: "var(--in, 0)" }} aria-hidden>
          <div className="relative aspect-square w-[min(86vw,62vh)] -translate-y-[6vh]">
            <canvas ref={mapRef} width={640} height={640} className="absolute inset-0 size-full" />
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible text-primary">
              <path d={routePath(map, plan)} fill="none" stroke="var(--card)" strokeWidth="1.9" strokeLinecap="round" />
              <path d={routePath(map, plan)} fill="none" stroke="currentColor" strokeWidth="0.7" strokeDasharray="1.6 1.6" />
              <path ref={flownRef} d={routePath(map, plan)} pathLength={1} fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="1" strokeDashoffset={quiet ? 0 : 1} />
              <g ref={planeRef}>
                <path
                  d="M4.200 0c0-.4-.5-.6-1.200-.6H1.100L-1-3.800h-.9l1 3.200h-1.700l-.8-1h-.7l.4 1.600-.4 1.600h.7l.8-1h1.700l-1 3.200H-1L1.100.6H3C3.700.6 4.200.4 4.200 0z"
                  fill="currentColor"
                  stroke="var(--card)"
                  strokeWidth="0.5"
                />
              </g>
            </svg>
          </div>
        </div>
      )}
      <div ref={hazeRef} className="absolute inset-0 bg-background opacity-0" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={photoRef} alt="" className="pointer-events-none absolute rounded-sm object-cover opacity-0 will-change-transform" />
      <div
        ref={footRef}
        className="absolute inset-x-0 bottom-0 flex justify-center px-3 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] sm:pb-8"
      >
        <ProgressLine ref={lineRef} from={HOME_NAME} to={to} still={quiet} />
      </div>
      <Button
        ref={skipRef}
        type="button"
        variant="secondary"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => control.current.skip()}
        className={cn("absolute top-[max(1rem,env(safe-area-inset-top))] right-4 h-11 px-4 md:h-9", quiet && "hidden")}
      >
        <X />
        Skip
      </Button>
    </div>
  );
}

function set(el: HTMLElement, box: Box, opacity: number, blur: number, scale: number) {
  el.style.left = `${box.left}px`;
  el.style.top = `${box.top}px`;
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
  el.style.opacity = opacity.toFixed(3);
  el.style.filter = blur > 0.1 ? `blur(${blur.toFixed(1)}px)` : "";
  el.style.transform = `scale(${scale.toFixed(4)})`;
}

// The paper behind the pages as the screen shows it, 0 to 1 per colour: the haze
// of the film has to end in exactly this.
function screenColour(el: HTMLElement): [number, number, number] {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const g = canvas.getContext("2d");
  if (!g) return [0.966, 0.949, 0.911];
  g.fillStyle = getComputedStyle(el).backgroundColor;
  g.fillRect(0, 0, 1, 1);
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
  return [r / 255, gr / 255, b / 255];
}

export function deviceOf() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return { coarse: isCoarsePointer(), memoryGb: nav.deviceMemory, cores: nav.hardwareConcurrency };
}
