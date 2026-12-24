"use client";

// The pictures of the walkthrough, made of the app's own pieces. Each is drawn in
// a box of 320 by 280 units (u) that Stage scales to the room there is. All are
// decoration: the words of the step say the same.
import { useState, type CSSProperties, type ReactNode } from "react";
import { motion } from "motion/react";
import { Cast, Pause } from "lucide-react";

// Relative: vitest runs without the @/ alias.
import { imgUrl } from "../../lib/img-url";
import { rankProgress, RANKS } from "../../lib/passport/ranks";
import { cn } from "../../lib/utils";
import { RankEmblem } from "../passport/RankEmblem";
import { StampArt } from "../passport/stamps/StampArt";
import { Scene } from "../subscriptions/PlanArt";
import { LAST_PRINTS, ON_THE_GLOBE, POSTCARD, SLIDES, TIMELINE, type WalkPhoto } from "./demo-photo-ids";
import { GLOBE, GLOBE_LAND } from "./globe-land";
import { DENMARK, ITALY, JAPAN, NORWAY } from "./stamp-samples";

const u = (n: number) => `calc(var(--u) * ${n})`;
const box = (left: number, top: number, width: number, height?: number): CSSProperties => ({
  left: u(left),
  top: u(top),
  width: u(width),
  height: height === undefined ? undefined : u(height),
});

const DROP = { type: "spring", stiffness: 170, damping: 19 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

export function Stage({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden className="absolute inset-0 [container-type:size]">
      <div
        className="absolute inset-0 grid place-items-center"
        style={{ "--u": "min(100cqw / 320, 100cqh / 280, 1.5px)" } as CSSProperties}
      >
        <div className="relative select-none" style={{ width: u(320), height: u(280) }}>
          {children}
        </div>
      </div>
    </div>
  );
}

// The sizes used here are the ones steps.ts loads ahead.
function Photo({ photo, size = 400, className }: { photo: WalkPhoto; size?: 400 | 1200; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative size-full overflow-hidden bg-muted">
      {failed ? (
        <Scene id={photo.drawing} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imgUrl(photo.id, size)}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          className={cn("absolute inset-0 size-full object-cover", className)}
        />
      )}
    </div>
  );
}

function Print({
  photo,
  caption = photo.place,
  left,
  top,
  width,
  turn,
  delay,
  tape = true,
}: {
  photo: WalkPhoto;
  caption?: string;
  left: number;
  top: number;
  width: number;
  turn: number;
  delay: number;
  tape?: boolean;
}) {
  return (
    <motion.div
      className="absolute bg-card text-foreground shadow-[0_4px_18px_var(--paper-shadow)]"
      style={{ ...box(left, top, width), padding: u(6) }}
      initial={{ opacity: 0, y: 30, rotate: turn * 2.4 }}
      animate={{ opacity: 1, y: 0, rotate: turn }}
      transition={{ ...DROP, delay }}
    >
      {tape && (
        <span
          className="absolute left-1/2 -translate-x-1/2 rotate-2 bg-tape shadow-sm"
          style={{ top: u(-7), width: u(42), height: u(14) }}
        />
      )}
      <div className="aspect-[5/4]">
        <Photo photo={photo} />
      </div>
      <p className="truncate text-center font-hand leading-none" style={{ fontSize: u(18), paddingTop: u(6), paddingBottom: u(1) }}>
        {caption}
      </p>
    </motion.div>
  );
}

function Year({ year, top, delay }: { year: string; top: number; delay: number }) {
  return (
    <motion.span
      className="absolute bg-card text-center font-hand leading-none text-foreground shadow-[0_2px_8px_var(--paper-shadow)]"
      style={{ ...box(128, top, 64), fontSize: u(27), paddingBlock: u(4) }}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...DROP, delay }}
    >
      {year}
    </motion.span>
  );
}

const Dot = ({ top }: { top: number }) => (
  <span className="absolute rounded-full border-2 border-primary bg-background" style={box(154, top, 12, 12)} />
);

export function TimelinePicture() {
  const [first, second, third] = TIMELINE;
  return (
    <>
      <span className="absolute bg-border" style={box(159, 0, 2, 280)} />
      <motion.span
        className="absolute origin-top bg-primary"
        style={box(158.5, 0, 3, 280)}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 0.86 }}
        transition={{ duration: 1.5, ease: EASE }}
      />
      <Dot top={62} />
      <Dot top={142} />
      <Dot top={214} />
      <Print photo={first.photo} left={12} top={14} width={120} turn={-4} delay={0.2} />
      <Print photo={second.photo} left={190} top={92} width={120} turn={4} delay={0.6} />
      <Print photo={third.photo} left={14} top={160} width={116} turn={-2} delay={0.8} />
      <Year year={first.year} top={8} delay={0.1} />
      <Year year={second.year} top={88} delay={0.45} />
    </>
  );
}

// On the globe: Skagen, Lofoten, Split, Lisbon, Reykjavik, Crete and New York.
const PINS: [number, number][] = [
  [70.4, 91],
  [123.1, 94.7],
  [149.7, 93.6],
  [117.8, 141.6],
  [146.7, 111.5],
  [153.2, 137.2],
  [166.7, 149.1],
];
const HOME = PINS[4];

export function GlobePicture() {
  const { x, y, r } = GLOBE;
  return (
    <>
      <svg viewBox="0 0 320 280" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <radialGradient id="walk-sea" cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#c3dfe8" />
            <stop offset="1" stopColor="#6d9fb6" />
          </radialGradient>
          <radialGradient id="walk-shade" cx="0.38" cy="0.32" r="0.72">
            <stop offset="0.6" stopColor="#33261c" stopOpacity="0" />
            <stop offset="1" stopColor="#33261c" stopOpacity="0.45" />
          </radialGradient>
        </defs>
        <circle cx={x} cy={y} r={r + 7} fill="#c3dfe8" opacity="0.12" />
        <circle cx={x} cy={y} r={r} fill="url(#walk-sea)" />
        <path d={GLOBE_LAND} fill="#ecdcb4" stroke="#b99f6c" strokeWidth="0.7" strokeLinejoin="round" />
        <circle cx={x} cy={y} r={r} fill="url(#walk-shade)" />
        {PINS.filter((p) => p !== HOME).map(([px, py], i) => (
          <motion.path
            key={px}
            d={`M${HOME[0]} ${HOME[1]}Q${(HOME[0] + px) / 2} ${(HOME[1] + py) / 2 - Math.abs(HOME[0] - px) * 0.35 - 6} ${px} ${py}`}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="1.4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.8 }}
            transition={{ duration: 0.4, delay: 0.5 + i * 0.09 }}
          />
        ))}
        {PINS.map(([px, py], i) => (
          <g key={px} transform={`translate(${px} ${py})`}>
            <motion.g initial={{ opacity: 0, y: -22 }} animate={{ opacity: 1, y: 0 }} transition={{ ...DROP, delay: 0.2 + i * 0.09 }}>
              <path d="M0 0c-4-5-7-8-7-12a7 7 0 1 1 14 0c0 4-3 7-7 12z" fill="var(--primary)" stroke="var(--card)" strokeWidth="1.2" />
              <circle cy="-12" r="2.6" fill="var(--card)" />
            </motion.g>
          </g>
        ))}
        <motion.path
          d="M168 151L204 176"
          stroke="var(--card)"
          strokeWidth="1.6"
          strokeDasharray="3 3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        />
      </svg>
      <Print photo={ON_THE_GLOBE.photo} caption={`${ON_THE_GLOBE.photo.place}, ${ON_THE_GLOBE.year}`} left={192} top={156} width={122} turn={4} delay={1} tape={false} />
    </>
  );
}

export function PostcardPicture() {
  const face = "absolute inset-0 flex text-neutral-800 shadow-[0_8px_26px_var(--paper-shadow)] backface-hidden";
  return (
    <>
      <Print photo={POSTCARD.under} left={14} top={8} width={150} turn={-7} delay={0} />
      {/* It arrives as a photo and turns over once. The fade stays out here: it
          would flatten the two sides of the card. */}
      <motion.div
        className="absolute perspective-distant"
        style={box(42, 92, 266, 172)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        <motion.div
          className="relative size-full transform-3d"
          initial={{ rotate: 5, rotateY: 0 }}
          animate={{ rotate: 2, rotateY: 180 }}
          transition={{ duration: 1, ease: EASE, delay: 0.75 }}
        >
          <div className={cn(face, "flex-col bg-white")} style={{ padding: u(8) }}>
            <div className="min-h-0 flex-1">
              <Photo photo={POSTCARD.photo} />
            </div>
          </div>
          <div className={cn(face, "rotate-y-180 bg-[oklch(0.965_0.03_85)]")} style={{ padding: u(14), gap: u(12) }}>
            <div className="flex min-w-0 flex-[1.35] flex-col justify-between">
              <p className="font-hand leading-[1.15]" style={{ fontSize: u(21) }}>
                {POSTCARD.note}
              </p>
              <p className="font-hand leading-none text-primary" style={{ fontSize: u(20) }}>
                {POSTCARD.writer}
              </p>
            </div>
            <span className="w-px bg-neutral-400/60" />
            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div className="self-end border-2 border-dashed border-primary/60 bg-white" style={{ width: u(50), height: u(56), padding: u(4) }}>
                <Photo photo={POSTCARD.photo} />
              </div>
              <p className="font-hand leading-none" style={{ fontSize: u(18) }}>
                {POSTCARD.address.map((line) => (
                  <span key={line} className="block border-b border-neutral-400/60" style={{ paddingBlock: u(4) }}>
                    {line}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}

function Pressed({ sample, left, top, size, turn, delay }: { sample: typeof ITALY; left: number; top: number; size: number; turn: number; delay: number }) {
  return (
    <motion.div
      className="absolute"
      style={box(left, top, size, size)}
      initial={{ opacity: 0, scale: 1.7, rotate: turn + 6 }}
      animate={{ opacity: 1, scale: 1, rotate: turn }}
      transition={{ duration: 0.26, ease: "easeIn", delay }}
    >
      <StampArt stamp={sample.stamp} design={sample.design} className="size-full" />
    </motion.div>
  );
}

export function PassportPicture() {
  return (
    <div className="absolute bg-primary shadow-[0_14px_34px_rgb(0_0_0/0.35)]" style={{ ...box(4, 26, 312, 230), padding: u(6), borderRadius: u(8) }}>
      <div className="relative flex size-full overflow-hidden bg-[#f8efde] text-[#8d7a60]" style={{ borderRadius: u(4) }}>
        {/* The fold between the two pages. */}
        <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 bg-linear-to-r from-transparent via-black/20 to-transparent" style={{ width: u(26) }} />
        {["12", "13"].map((page, i) => (
          <span key={page} className={cn("absolute font-hand leading-none", i ? "right-0" : "left-0")} style={{ bottom: u(5), fontSize: u(14), paddingInline: u(9) }}>
            {page}
          </span>
        ))}
        <Pressed sample={DENMARK} left={8} top={6} size={104} turn={-9} delay={0.25} />
        <Pressed sample={NORWAY} left={40} top={106} size={104} turn={5} delay={0.55} />
        <Pressed sample={JAPAN} left={190} top={4} size={104} turn={8} delay={0.85} />
        <Pressed sample={ITALY} left={160} top={104} size={110} turn={-6} delay={1.3} />
      </div>
    </div>
  );
}

const XP = 3640;
// Colours from the app's own palette of people.
const RACE = [
  { name: "Inger", color: "#962d76", xp: 4120 },
  { name: "Freja", color: "#1e8526", xp: XP },
  { name: "Jonas", color: "#0076c1", xp: 2280 },
];
const xpText = (n: number) => `${n.toLocaleString("en-US")} XP`;

export function RankPicture() {
  const { rank, next, share, xpToNext } = rankProgress(XP);
  return (
    <>
      <div className="absolute flex items-center bg-card shadow-[0_4px_18px_var(--paper-shadow)]" style={{ ...box(6, 6, 308, 92), padding: u(12), gap: u(12) }}>
        <motion.span
          className="shrink-0"
          style={{ width: u(68), height: u(68) }}
          initial={{ opacity: 0, scale: 1.5, rotate: -30 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ ...DROP, delay: 0.2 }}
        >
          <RankEmblem level={rank.level} className="size-full" />
        </motion.span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between">
            <span className="font-hand leading-none font-bold" style={{ fontSize: u(29) }}>
              {rank.name}
            </span>
            <span className="font-extrabold tabular-nums" style={{ fontSize: u(14) }}>
              {xpText(XP)}
            </span>
          </span>
          <span className="block overflow-hidden bg-border" style={{ height: u(7), marginBlock: u(6) }}>
            <motion.span
              className="block h-full origin-left bg-primary"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: share }}
              transition={{ duration: 1, ease: EASE, delay: 0.4 }}
            />
          </span>
          <span className="block text-muted-foreground tabular-nums" style={{ fontSize: u(13), lineHeight: 1.2 }}>
            {next ? `${xpText(xpToNext)} to ${next.name}` : RANKS[RANKS.length - 1].name}
          </span>
        </span>
      </div>
      <p className="absolute font-hand leading-none font-bold" style={{ ...box(10, 112, 300), fontSize: u(25) }}>
        The family race
      </p>
      {RACE.map((row, i) => (
        <div key={row.name} className="absolute" style={box(10, 144 + i * 46, 300, 44)}>
          <span className="flex justify-between leading-none font-bold" style={{ fontSize: u(13.5) }}>
            {row.name}
            <span className="tabular-nums">{xpText(row.xp)}</span>
          </span>
          <span className="absolute inset-x-0 border-t-2 border-dotted border-muted-foreground/50" style={{ top: u(28) }} />
          {/* As wide as the track, so a share of itself is a share of the track. */}
          <motion.span
            className="absolute inset-x-0"
            style={{ top: u(16) }}
            initial={{ x: "0%" }}
            animate={{ x: `${(row.xp / RACE[0].xp) * 90}%` }}
            transition={{ duration: 1.1, ease: EASE, delay: 0.5 + i * 0.12 }}
          >
            <span
              className="grid place-items-center rounded-full font-extrabold text-white shadow-[0_0_0_3px_var(--background)]"
              style={{ width: u(25), height: u(25), fontSize: u(13), backgroundColor: row.color }}
            >
              {row.name[0]}
            </span>
          </motion.span>
        </div>
      ))}
    </>
  );
}

// One photo on the TV with its caption. With a delay it fades in over the one before.
function Slide({ slide, delay }: { slide: (typeof SLIDES)[number]; delay?: number }) {
  const later = delay !== undefined;
  return (
    <motion.div
      className="absolute inset-0 flex flex-col bg-black"
      initial={later && { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.1, delay }}
    >
      <div className="min-h-0 flex-1 overflow-hidden">
        <motion.div className="size-full" initial={later && { scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 5, ease: "easeOut", delay }}>
          {/* The wide screen cuts the photo: more off the ground than off the heads. */}
          <Photo photo={slide.photo} size={1200} className="object-[50%_25%]" />
        </motion.div>
      </div>
      <p className="text-center font-hand leading-none text-white" style={{ fontSize: u(20), paddingTop: u(7), paddingBottom: u(3) }}>
        {slide.caption}
      </p>
    </motion.div>
  );
}

export function SlideshowPicture() {
  const [first, second] = SLIDES;
  return (
    <>
      <span className="absolute rounded-full bg-accent/25 blur-2xl" style={box(30, 30, 260, 170)} />
      <div className="absolute bg-black shadow-[0_16px_40px_rgb(0_0_0/0.45)]" style={{ ...box(10, 20, 300, 192), padding: u(7), borderRadius: u(5) }}>
        <div className="relative size-full">
          <Slide slide={first} />
          <Slide slide={second} delay={0.9} />
        </div>
      </div>
      <span className="absolute bg-black" style={box(146, 212, 28, 14)} />
      <span className="absolute bg-black" style={{ ...box(100, 225, 120, 6), borderRadius: u(3) }} />
      {/* The phone that started it, clear of the last word of the caption. */}
      <motion.div
        className="absolute flex flex-col items-center justify-between border-2 border-background/70 bg-background text-foreground"
        style={{ ...box(264, 168, 50, 102), borderRadius: u(9), padding: u(8) }}
        initial={{ opacity: 0, y: 36, rotate: 14 }}
        animate={{ opacity: 1, y: 0, rotate: 7 }}
        transition={{ ...DROP, delay: 0.3 }}
      >
        <Cast className="text-primary" style={{ width: u(20), height: u(20) }} />
        <span className="w-full" style={{ height: u(30) }}>
          <Photo photo={second.photo} />
        </span>
        <Pause fill="currentColor" strokeWidth={0} style={{ width: u(20), height: u(20) }} />
      </motion.div>
    </>
  );
}

export function EndPicture() {
  const [first, second, third] = LAST_PRINTS;
  return (
    <>
      <Print photo={first} left={14} top={18} width={146} turn={-6} delay={0.05} />
      <Print photo={second} left={160} top={34} width={146} turn={5} delay={0.2} />
      <Print photo={third} left={76} top={126} width={164} turn={-2} delay={0.35} />
    </>
  );
}
