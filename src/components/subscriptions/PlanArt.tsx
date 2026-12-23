// The drawings on /subscriptions: a small landscape for a family plan's
// polaroid and a passport stamp for a personal feature. Decorative: the card
// text next to them says the same, so both are hidden from screen readers.
import { CalendarHeart, Clapperboard, Flag, Globe, Heart, Images, MapPin, Projector, Users, type LucideIcon } from "lucide-react";

import type { StampId } from "@/lib/pricing-copy";
import { rotationFor } from "@/lib/scrapbook";
import { cn } from "@/lib/utils";

export type SceneId = "beach" | "mountains" | "islands";

export function Scene({ id }: { id: SceneId }) {
  return (
    <svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid slice" aria-hidden className="block h-full w-full">
      <rect width="320" height="170" fill="var(--country-sea)" />
      {id === "beach" && (
        <>
          <rect width="320" height="92" fill="var(--accent)" />
          <circle cx="226" cy="78" r="27" fill="var(--primary)" />
          <path d="M0 92h320v60H0z" fill="var(--country-wishlist)" />
          <path d="M186 101h80M200 110h52M213 119h26" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
          <path d="M0 132c58-16 116-15 178-5 54 9 98 8 142 0v43H0z" fill="var(--chart-2)" />
          <path d="M74 142 88 90" stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round" />
          <path d="M42 97c10-23 35-34 59-27 14 4 25 13 31 25-15-4-29-2-45-2-15 0-29 0-45 4z" fill="var(--primary)" />
          <path d="M101 70c-9 5-14 13-14 23M101 70c5 7 7 15 5 23" stroke="var(--card)" strokeWidth="2.5" fill="none" />
        </>
      )}
      {id === "mountains" && (
        <>
          <circle cx="82" cy="44" r="17" fill="var(--accent)" />
          <path d="M-10 132 66 60l34 32 58-66 84 82 30-28 62 58v32H-10z" fill="var(--chart-5)" />
          <path d="m158 26-27 31 14 5 12-9 13 13 20-9z" fill="var(--card)" />
          <path d="M-6 170c30-42 84-52 136-38 62 17 122 10 196-22v60z" fill="var(--chart-4)" />
          <path d="m214 143 25-37 25 37z" fill="var(--primary)" />
          <path d="m239 106-7 37h14z" fill="var(--foreground)" />
          <path d="m44 146 10-30 10 30zM70 142l8-24 8 24z" fill="var(--foreground)" opacity=".55" />
        </>
      )}
      {id === "islands" && (
        <>
          <rect width="320" height="170" fill="var(--country-wishlist)" />
          <path d="M0 0h320v84H0z" fill="var(--country-sea)" />
          <path d="M22 84c18-34 50-44 76-26 14-22 44-20 58 26z" fill="var(--chart-4)" />
          <path d="M196 84c12-22 34-27 52-12 14-13 34-8 44 12z" fill="var(--chart-5)" />
          <path d="M34 44c40-26 92-28 146 4" stroke="var(--primary)" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" fill="none" />
          <path d="m178 50 30-14-7 27-9-8-8 5z" fill="var(--primary)" />
          <path d="M128 134h70l-13 17h-45z" fill="var(--foreground)" />
          <path d="M160 130V88l32 42zM154 130V98l-22 32z" fill="var(--card)" />
          <path d="M30 116h44M52 128h30M228 112h50M246 126h38" stroke="var(--country-sea)" strokeWidth="3" strokeLinecap="round" opacity=".7" />
        </>
      )}
    </svg>
  );
}

const STAMPS: Record<StampId, { icon: LucideIcon; text: string; color: string }> = {
  timeline: { icon: Images, text: "Timeline", color: "text-chart-3" },
  "photo-map": { icon: MapPin, text: "Photo map", color: "text-chart-4" },
  slideshow: { icon: Clapperboard, text: "Slideshow", color: "text-muted-foreground" },
  countries: { icon: Flag, text: "Countries", color: "text-primary" },
  "this-day": { icon: CalendarHeart, text: "On this day", color: "text-chart-4" },
  wishlist: { icon: Heart, text: "Wishlist", color: "text-destructive" },
  globe: { icon: Globe, text: "3D globe", color: "text-chart-4" },
  together: { icon: Users, text: "Together", color: "text-primary" },
  projector: { icon: Projector, text: "Projector", color: "text-chart-3" },
};

export function Stamp({ id, className }: { id: StampId; className?: string }) {
  const { icon: Icon, text, color } = STAMPS[id];
  const arc = `stamp-${id}`;
  return (
    <span aria-hidden className={cn("relative block size-24", color, className)} style={{ rotate: `${rotationFor(id, 12)}deg` }}>
      <svg viewBox="0 0 100 100" className="size-full" fill="none" stroke="currentColor">
        <circle cx="50" cy="50" r="47" strokeWidth="2.5" />
        <circle cx="50" cy="50" r="28" strokeWidth="1.5" strokeDasharray="3 3" />
        <path id={arc} d="M50 50m-34 0a34 34 0 1 1 68 0" stroke="none" />
        <text fill="currentColor" stroke="none" fontSize="11.5" fontWeight="800" textAnchor="middle">
          <textPath href={`#${arc}`} startOffset="50%">
            {text}
          </textPath>
        </text>
        <path d="M22 72c8 9 17 13 28 13s20-4 28-13" strokeWidth="1.5" />
      </svg>
      <Icon className="absolute top-1/2 left-1/2 size-6 -translate-x-1/2 -translate-y-1/2" strokeWidth={2} />
    </span>
  );
}
