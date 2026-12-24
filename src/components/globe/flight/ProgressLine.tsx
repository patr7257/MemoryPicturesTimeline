"use client";

// The slip of paper at the foot of the flight: from, to, a small plane on the
// line between them, and what is left. The numbers are written straight into the
// page, sixty times a second, past React.
import { useImperativeHandle, useRef, type Ref } from "react";

import type { Progress } from "@/lib/flight-plan";

export type ProgressHandle = { show: (progress: Progress, circling: boolean) => void };

const number = new Intl.NumberFormat("en-US");

export function ProgressLine({
  from,
  to,
  still = false,
  ref,
}: {
  from: string;
  to: string;
  // Only the route, no moving parts.
  still?: boolean;
  ref?: Ref<ProgressHandle>;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const flown = useRef<HTMLSpanElement>(null);
  const plane = useRef<HTMLSpanElement>(null);
  const left = useRef<HTMLSpanElement>(null);
  const height = useRef<HTMLSpanElement>(null);
  const clock = useRef<HTMLSpanElement>(null);

  useImperativeHandle(ref, () => ({
    show({ share, kmLeft, clock: time, metres }, circling) {
      const write = (el: HTMLElement | null, text: string) => {
        if (el && el.textContent !== text) el.textContent = text;
      };
      const togo = circling ? `Circling over ${to}` : `${number.format(kmLeft)} km to go`;
      write(left.current, togo);
      write(height.current, circling ? "" : `${number.format(metres)} m high`);
      write(clock.current, `${time} local`);
      if (flown.current) flown.current.style.transform = `scaleX(${share.toFixed(4)})`;
      if (plane.current) plane.current.style.transform = `translateX(${(share * 100).toFixed(2)}%)`;
      // In steps of ten, or a screen reader would never stop.
      const tenth = String(Math.floor(share * 10) * 10);
      if (bar.current && bar.current.getAttribute("aria-valuenow") !== tenth) {
        bar.current.setAttribute("aria-valuenow", tenth);
        bar.current.setAttribute("aria-valuetext", togo);
      }
    },
  }));

  return (
    <div className="pointer-events-none w-full max-w-xl bg-card px-4 pt-2.5 pb-3 text-foreground shadow-[0_6px_24px_oklch(0.2_0.03_55/0.28)] sm:px-6">
      <div className="flex items-baseline justify-between gap-4 font-hand text-[1.6rem]/8 font-bold">
        {/* Room for the ends of the handwriting, which reach out of their boxes. */}
        <span className="-mx-1 min-w-0 truncate px-1">{from}</span>
        <span className="-mx-1 min-w-0 truncate px-1 text-right">{to}</span>
      </div>
      <div
        ref={bar}
        role="progressbar"
        aria-label={`Flight from ${from} to ${to}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={still ? 100 : 0}
        className="relative mt-1 h-6"
      >
        <span className="absolute inset-x-2.5 top-1/2 -mt-px border-t-2 border-dashed border-muted-foreground/45" />
        <span
          ref={flown}
          className="absolute inset-x-2.5 top-1/2 -mt-[1.5px] h-[3px] origin-left bg-primary"
          style={still ? undefined : { transform: "scaleX(0)" }}
        />
        <span className="absolute top-1/2 left-0 size-2.5 -translate-y-1/2 rounded-full bg-primary" />
        <span className="absolute top-1/2 right-0 size-2.5 -translate-y-1/2 rounded-full border-2 border-primary bg-card" />
        {!still && (
          <span ref={plane} className="absolute inset-x-2.5 inset-y-0 will-change-transform">
            {/* A plane seen from above, nose to the right. */}
            <svg viewBox="0 0 24 24" className="absolute top-0 -left-3 size-6 fill-primary stroke-card stroke-[1.4]" aria-hidden>
              <path
                d="M22.4 12c0-.9-1.3-1.5-3-1.5h-4.6L9.6 2.6H7.4l2.5 7.9H5.6L3.7 8H2l1 4-1 4h1.700l1.900-2.500h4.300l-2.500 7.900h2.200l5.200-7.900h4.600c1.700 0 3-.6 3-1.500z"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        )}
      </div>
      {!still && (
        <div className="mt-1 flex items-baseline justify-between gap-3 text-sm font-semibold tabular-nums" aria-hidden>
          <span ref={left} className="min-w-0 truncate" />
          <span ref={height} className="shrink-0 text-muted-foreground max-[359px]:hidden" />
          <span ref={clock} className="shrink-0 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
