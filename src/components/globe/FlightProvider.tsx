"use client";

// Owns the flight to a vacation. Wrap a page in <FlightProvider> and open
// vacations with <FlightLink>: a plain click plays the flight and lands on
// /trips/[id]; everything else (modified clicks, vacations without coordinates, a
// flight that could not be loaded) behaves as an ordinary link. Reduced motion, no
// WebGL and a small device get a simpler flight (FlightShell). three.js is only
// reached through dynamic imports, never from this file.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { tripHref } from "@/lib/demo/ids";
import { flightEligible } from "@/lib/globe-math";
import { reportXp } from "@/lib/passport/report";
import { globeView } from "./flight/globe-view";
import { dropStage, fetchFlight, flightShell, flightShellNow, takeStage, warmStage, type ShellModule } from "./flight/warm";
import type { FlightTarget } from "./types";
import { prefersReducedMotion } from "./webgl";

// Do not make anyone wait for a download to watch an animation.
const LOAD_BUDGET_MS = 400;
const IDLE_PRELOAD_MS = 2500;

type FlightApi = {
  // True while a flight plays (the page's own globe pauses).
  flying: boolean;
  // Starts a flight to `href`. Returns true when it took over the navigation
  // (the caller must preventDefault), false when it declined (plain link).
  start: (target: FlightTarget, href: Route) => boolean;
  // A flight is likely: get the stage ready.
  preload: () => void;
};

const FlightContext = createContext<FlightApi | null>(null);

// Null outside a FlightProvider: callers then navigate normally.
export function useFlight(): FlightApi | null {
  return useContext(FlightContext);
}

export function FlightProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [flying, setFlying] = useState(false);
  const busy = useRef(false);

  // The files, once the page is idle, so the first flight already has them.
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const id = conn?.saveData ? 0 : window.setTimeout(fetchFlight, IDLE_PRELOAD_MS);
    return () => {
      window.clearTimeout(id);
      dropStage();
    };
  }, []);

  const start = useCallback(
    (target: FlightTarget, href: Route): boolean => {
      if (busy.current) return true; // a flight is already on its way
      if (!flightEligible(target.lat, target.lng)) return false;
      busy.current = true;
      // The page is fetched while the plane flies.
      router.prefetch(href);
      const open = () => {
        reportXp("globe_flight");
        router.push(href);
      };
      const launch = ({ FlightShell }: ShellModule) => {
        // On <body>, with a root of its own: it outlives the page it starts from.
        const host = document.createElement("div");
        document.body.appendChild(host);
        const root = createRoot(host);
        const view = globeView();
        setFlying(true);
        root.render(
          <FlightShell
            target={target}
            stage={takeStage()}
            view={view}
            quiet={prefersReducedMotion()}
            open={open}
            arrived={() => window.location.pathname === href}
            onDone={() => {
              root.unmount();
              host.remove();
              busy.current = false;
              setFlying(false);
            }}
          />,
        );
      };
      const now = flightShellNow();
      if (now) launch(now);
      else {
        void Promise.race([
          flightShell().catch(() => null),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), LOAD_BUDGET_MS)),
        ]).then((shell) => {
          if (shell) return launch(shell);
          busy.current = false;
          router.push(href);
        });
      }
      return true;
    },
    [router],
  );

  const api = useMemo<FlightApi>(() => ({ flying, start, preload: warmStage }), [flying, start]);

  return <FlightContext.Provider value={api}>{children}</FlightContext.Provider>;
}

type FlightLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  trip: {
    id: string;
    title: string;
    lat: number | null;
    lng: number | null;
    locationName?: string | null;
    coverPhotoId?: string | null;
  };
};

// A real link to /trips/[id]. A plain primary click plays the flight when a
// FlightProvider is above and the vacation has coordinates; Ctrl, Cmd, Shift,
// Alt and middle clicks, and "open in new tab" from the keyboard or context
// menu, stay ordinary link behaviour.
export function FlightLink({ trip, onClick, onPointerEnter, onFocus, ...rest }: FlightLinkProps) {
  const flight = useFlight();
  const href = tripHref(trip.id);
  return (
    <Link
      href={href}
      {...rest}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        flight?.preload();
      }}
      onFocus={(e) => {
        onFocus?.(e);
        flight?.preload();
      }}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !flight) return;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (rest.target && rest.target !== "_self") return;
        if (trip.lat === null || trip.lng === null) return;
        const target: FlightTarget = {
          id: trip.id,
          title: trip.title,
          // "Kyoto, Japan" is too long for the line under the flight.
          place: trip.locationName?.split(",")[0].trim() || null,
          lat: trip.lat,
          lng: trip.lng,
          coverPhotoId: trip.coverPhotoId ?? null,
        };
        if (flight.start(target, href)) e.preventDefault();
      }}
    />
  );
}
