import type { CSSProperties, ReactElement } from "react";
import type { Stamp, StampDesign } from "@/lib/passport/types";
// Relative: vitest runs without the @/ alias.
import { hashCode } from "../../../lib/scrapbook";
import { cn } from "../../../lib/utils";
import { FRAMES, PAPER, RETURN_FRAMES, type Frame, type ReturnFrame, type Slot } from "./frames";
import { LINE_HEIGHT, fitPlace, fitText, ordinal, printedDate, sameName, spokenDate, type DateStyle, type Face, type Fitted } from "./lettering";
import { MOTIFS } from "./motifs";
import { OWN_NAMES } from "./own-names";
import wear from "./wear.webp";

// Worn ink: one alpha texture that every stamp shares, each showing its own
// part. Moving a painted page is smooth, repainting six masked stamps on every
// frame is not: animate a page with transform only.
// Written by scripts/gen-stamp-catalog.mjs.
const WORN: CSSProperties = {
  maskImage: `url(${wear.src})`,
  WebkitMaskImage: `url(${wear.src})`,
  maskSize: "260% 260%",
  WebkitMaskSize: "260% 260%",
};

// Each reads at 4.5:1 or better on the cream passport paper.
export const STAMP_INKS = ["#a8322a", "#27498c", "#2c6243", "#17637a", "#5d3a80", "#9a470e", "#38332f", "#98285a"] as const;

const FONTS: Record<Face, string> = {
  sans: "var(--font-nunito, Nunito), sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  hand: "var(--font-caveat, Caveat), cursive",
  type: "'Courier New', Courier, monospace",
};
const WEIGHTS: Record<Face, number> = { sans: 900, serif: 700, hand: 700, type: 700 };
// How far the baseline sits below the middle of the letters, in em.
const DROP: Record<Face, number> = { sans: 0.35, serif: 0.35, hand: 0.27, type: 0.31 };

// The three lettering styles a frame comes in.
const LETTERING: { name: Face; caps: boolean; spacing: number; place: Face; date: Face }[] = [
  { name: "sans", caps: true, spacing: 0.06, place: "sans", date: "sans" },
  { name: "serif", caps: false, spacing: 0.02, place: "serif", date: "serif" },
  { name: "sans", caps: true, spacing: 0.12, place: "hand", date: "type" },
];
const DATE_STYLES: DateStyle[] = ["short", "dots", "short", "iso", "short"];
const ENTRY_WORDS = ["ENTRY", "ARRIVED", "ADMITTED", "WELCOME"];
// Below this a place is shortened instead of printed smaller.
const SMALLEST = 8.8;

/** What a screen reader says: "Denmark, 4 July 1998". */
export function stampLabel(stamp: Stamp): string {
  const visit = stamp.visit > 1 ? `${ordinal(stamp.visit)} visit` : null;
  return [stamp.countryName, visit, spokenDate(stamp.date)].filter(Boolean).join(", ");
}

// Bounds of a silhouette, so a wide country can fill a wide picture box.
function shapeBounds(path: string) {
  let [x, y, x0, y0, x1, y1] = [0, 0, 100, 100, 0, 0];
  for (const part of path.split("M").slice(1)) {
    const v = (part.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    for (let i = 0; i + 1 < v.length; i += 2) {
      [x, y] = i === 0 ? [v[0], v[1]] : [x + v[i], y + v[i + 1]];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

type Pens = { ink: string; bare: string };

function Words({ slot, face, text, spacing = 0, pens, id }: { slot: Slot; face: Face; text: Fitted; spacing?: number; pens: Pens; id: string }) {
  const { size, lines } = text;
  const look = {
    fontFamily: FONTS[face],
    fontWeight: WEIGHTS[face],
    fontSize: Math.round(size * 10) / 10,
    letterSpacing: spacing ? Math.round(size * spacing * 100) / 100 : undefined,
    fill: slot.bare ? pens.bare : pens.ink,
    textAnchor: "middle" as const,
  };
  if (slot.arc) {
    const { r, under } = slot.arc;
    return (
      <>
        <path id={id} fill="none" d={`M${slot.x - r} ${slot.y}A${r} ${r} 0 0 ${under ? 0 : 1} ${slot.x + r} ${slot.y}`} />
        <text {...look}>
          <textPath href={`#${id}`} startOffset="50%">{lines.join(" ")}</textPath>
        </text>
      </>
    );
  }
  const step = size * LINE_HEIGHT;
  const first = slot.y - ((lines.length - 1) * step) / 2 + size * DROP[face];
  // Letter spacing also follows the last letter: half of it brings the line back to the middle.
  const x = slot.x + (size * spacing) / 2;
  return (
    <text {...look} x={x} transform={slot.turn ? `rotate(${slot.turn} ${slot.x} ${slot.y})` : undefined}>
      {lines.map((line, i) => (
        <tspan key={i} x={x} y={Math.round((first + i * step) * 10) / 10}>{line}</tspan>
      ))}
    </text>
  );
}

function Picture({ art, design, style, pens, id, plain }: { art: Frame["art"]; design: StampDesign; style: number; pens: Pens; id: string; plain?: boolean }) {
  const ink = art.bare ? pens.bare : pens.ink;
  const paper = art.bare ? pens.ink : pens.bare;
  const motif = design.motif && !plain ? MOTIFS[design.motif] : undefined;
  const parts: ReactElement[] = [];
  if (design.shape) {
    const b = shapeBounds(design.shape);
    // Behind a drawing the country is a pale, larger shadow of itself.
    const scale = Math.min(art.w / b.w, art.h / b.h) * (motif ? 1.12 : 1);
    const place = `translate(${(art.x - b.x * scale).toFixed(1)} ${(art.y - b.y * scale).toFixed(1)}) scale(${scale.toFixed(3)})`;
    if (motif) {
      parts.push(<path key="shape" d={design.shape} fillRule="evenodd" transform={place} fill={ink} opacity={0.17} />);
    } else if (style === 1 && !plain) {
      parts.push(
        <pattern key="lines" id={id} width="4" height="2.6" patternUnits="userSpaceOnUse" patternTransform={`scale(${(1 / scale).toFixed(3)}) rotate(-24)`}>
          <rect width="4" height="1.7" fill={ink} />
        </pattern>,
        <path key="shape" d={design.shape} fillRule="evenodd" transform={place} fill={`url(#${id})`} stroke={ink} strokeWidth={(1.5 / scale).toFixed(2)} strokeLinejoin="round" />,
      );
    } else if (style === 2 && !plain) {
      parts.push(
        <path key="shape" d={design.shape} fillRule="evenodd" transform={place} fill={ink} fillOpacity={0.24} stroke={ink} strokeWidth={(1.9 / scale).toFixed(2)} strokeLinejoin="round" />,
      );
    } else parts.push(<path key="shape" d={design.shape} fillRule="evenodd" transform={place} fill={ink} />);
  }
  if (motif) {
    const scale = Math.min(art.w / 100, art.h / 80);
    parts.push(
      <g key="motif" transform={`translate(${(art.x - 50 * scale).toFixed(1)} ${(art.y - 45 * scale).toFixed(1)}) scale(${scale.toFixed(3)})`} strokeLinecap="round" strokeLinejoin="round">
        {motif.map(([kind, d, width], i) => {
          const color = kind === "fill" || kind === "line" ? ink : paper;
          return kind === "fill" || kind === "cut" ? (
            <path key={i} d={d} fill={color} />
          ) : (
            <path key={i} d={d} fill="none" stroke={color} strokeWidth={width} />
          );
        })}
      </g>,
    );
  }
  return <>{parts}</>;
}

function dateStyleOf(design: StampDesign): DateStyle {
  if (design.code2 === "US") return "month-first";
  return DATE_STYLES[(design.frame * 3 + design.ink) % DATE_STYLES.length];
}

// A lone year has room to be large.
const dateSlot = (slot: Slot, stamp: Stamp): Slot => (stamp.date.kind === "year" ? { ...slot, size: slot.size * 1.2 } : slot);

function FirstVisit({ stamp, design, id }: { stamp: Stamp; design: StampDesign; id: string }) {
  const frame = FRAMES[design.frame % FRAMES.length] ?? FRAMES[0];
  const style = Math.floor(design.frame / FRAMES.length) % LETTERING.length;
  const type = LETTERING[style];
  const pens: Pens = frame.solid ? { ink: PAPER, bare: "currentColor" } : { ink: "currentColor", bare: PAPER };

  const own = OWN_NAMES[stamp.countryKey];
  const title = own ?? stamp.countryName;
  const word = stamp.trip || stamp.place ? ENTRY_WORDS[hashCode(stamp.countryKey) % ENTRY_WORDS.length] : "VISITED";
  // Under its own name a country gets its English one. Otherwise the wording
  // of a border stamp, unless a long name needs the room.
  const foreign = own && !sameName(own, stamp.countryName);
  let sub = foreign ? stamp.countryName.toUpperCase() : title.length > 18 ? "" : stamp.place ? word : (design.code3 ?? "");
  if (frame.code && sub === design.code3) sub = "";

  const caps = type.caps || Boolean(frame.name.arc);
  const fit = (slot: Slot) => ({ width: slot.w, height: slot.h, size: slot.size, lines: slot.lines });
  const setName = (slot: Slot) => fitText(caps ? title.toUpperCase() : title, type.name, { ...fit(slot), spacing: type.spacing });
  let nameSlot = frame.name;
  let name = setName(nameSlot);
  if (name.lines.length > 1 && !foreign) sub = "";
  if (frame.sub && !nameSlot.bare && frame.sub.y > nameSlot.y && (name.lines.length > 1 || !sub)) {
    // A name on two lines keeps clear of the line below it, or takes that line
    // as well when it is empty.
    const top = nameSlot.y - Math.max(nameSlot.size * 0.8, nameSlot.h ?? 0) / 2;
    const bottom = sub ? frame.sub.y - frame.sub.size * 0.55 : frame.sub.y + (name.lines.length > 1 ? 5 : 0);
    nameSlot = { ...nameSlot, y: (top + bottom) / 2, h: bottom - top };
    name = setName(nameSlot);
  }

  const hand = type.place === "hand" && !frame.place.arc && Boolean(stamp.place);
  const placeFace: Face = hand ? "hand" : type.place === "hand" ? "sans" : type.place;
  // Handwriting has small letters, so it is set larger to read the same.
  const grow = hand ? 1.3 : 1;
  const placeText = stamp.place ? (hand ? stamp.place : stamp.place.toUpperCase()) : word;
  const placeBox = { ...fit(frame.place), size: frame.place.size * grow, spacing: hand ? 0 : 0.03 };
  const place = fitPlace(placeText, placeFace, placeBox, SMALLEST * (hand ? 1.25 : 1));

  const when = dateSlot(frame.date, stamp);
  const date = fitText(printedDate(stamp.date, dateStyleOf(design)), type.date, { ...fit(when), spacing: 0.02 });

  return (
    <>
      {frame.draw}
      <Picture art={frame.art} design={design} style={style} pens={pens} id={`${id}-l`} />
      <Words slot={nameSlot} face={type.name} text={name} spacing={type.spacing} pens={pens} id={`${id}-n`} />
      {sub && frame.sub && <Words slot={frame.sub} face="sans" text={fitText(sub, "sans", { ...fit(frame.sub), spacing: 0.14 })} spacing={0.14} pens={pens} id={`${id}-s`} />}
      <Words slot={frame.place} face={placeFace} text={place} spacing={hand ? 0 : 0.03} pens={pens} id={`${id}-p`} />
      <Words slot={when} face={type.date} text={date} spacing={0.02} pens={pens} id={`${id}-d`} />
      {frame.code && design.code3 && <Words slot={frame.code} face="serif" text={fitText(design.code3, "serif", { ...fit(frame.code), spacing: 0.1 })} spacing={0.1} pens={pens} id={`${id}-c`} />}
    </>
  );
}

function ReturnVisit({ stamp, design, id }: { stamp: Stamp; design: StampDesign; id: string }) {
  const frame: ReturnFrame = RETURN_FRAMES[(Math.abs(stamp.variant) + stamp.visit) % RETURN_FRAMES.length];
  const pens: Pens = { ink: "currentColor", bare: PAPER };
  const fit = (slot: Slot) => ({ width: slot.w, height: slot.h, size: slot.size, lines: slot.lines });
  const when = dateSlot(frame.date, stamp);
  // "Saint Helena, Ascension and Tristan da Cunha" keeps its first island here.
  const name = fitPlace(stamp.countryName.toUpperCase(), "sans", { ...fit(frame.name), spacing: 0.05 }, 7.5);
  const words = (key: string, slot: Slot, face: Face, text: Fitted, spacing = 0) => <Words slot={slot} face={face} text={text} spacing={spacing} pens={pens} id={`${id}-${key}`} />;
  return (
    <>
      {frame.draw}
      <Picture art={frame.art} design={design} style={0} pens={pens} id={`${id}-l`} plain={Boolean(design.shape)} />
      {words("g", frame.greeting, "sans", fitText("BACK IN", "sans", { ...fit(frame.greeting), spacing: 0.14 }), 0.14)}
      {words("n", frame.name, "sans", name, 0.05)}
      {stamp.place && words("p", frame.place, "sans", fitPlace(stamp.place, "sans", fit(frame.place), SMALLEST))}
      {words("d", when, "sans", fitText(printedDate(stamp.date, dateStyleOf(design)), "sans", { ...fit(when), spacing: 0.02 }), 0.02)}
      {words("c", frame.count, "hand", fitText(ordinal(stamp.visit), "hand", fit(frame.count)))}
    </>
  );
}

/**
 * One passport stamp as a single svg in one ink. It has no hooks and no
 * randomness, so the server and the browser draw the same. The first visit is
 * the country's own full stamp, a later one a small "Back in ...".
 * Tilt and position are up to the page. Solid parts leave their words open in
 * the colour of --stamp-paper (the cream of the passport by default).
 */
export function StampArt({ stamp, design, size = 160, className }: { stamp: Stamp; design: StampDesign; size?: number; className?: string }) {
  const again = stamp.visit > 1;
  // A return is stamped in another ink than the first visit.
  const ink = STAMP_INKS[(design.ink + (again ? stamp.visit - 1 : 0)) % STAMP_INKS.length];
  // Each stamp shows its own part of the worn texture.
  const at = Math.abs(stamp.variant);
  const spot = `${at % 101}% ${Math.floor(at / 101) % 101}%`;
  const style: CSSProperties = { ...WORN, color: ink, maskPosition: spot, WebkitMaskPosition: spot };
  const id = `stamp-${stamp.id.replace(/[^\w-]/g, "_")}`;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={stampLabel(stamp)} className={cn("select-none", className)} style={style}>
      {again ? <ReturnVisit stamp={stamp} design={design} id={id} /> : <FirstVisit stamp={stamp} design={design} id={id} />}
    </svg>
  );
}
