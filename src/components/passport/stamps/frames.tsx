// The frame templates of the stamps, all in a 200 by 200 box. A template draws
// its border and says where the words and the picture go. The order is fixed:
// a country's `frame` in stamp-catalog.json is an index into FRAMES (plus
// FRAMES.length for each lettering style), and TEMPLATES in
// scripts/gen-stamp-catalog.mjs describes the same list.
import type { ReactNode } from "react";

// Where one text goes: its middle, the width it may take and its largest size.
export type Slot = {
  x: number;
  y: number;
  w: number;
  size: number;
  // More than one line, within this height.
  lines?: number;
  h?: number;
  // Along a circle instead: radius of the baseline, and which half.
  arc?: { r: number; under?: boolean };
  // Printed as bare paper on a solid part of the frame.
  bare?: boolean;
  turn?: number;
};

export type Frame = {
  id: string;
  draw: ReactNode;
  name: Slot;
  // The English name under the country's own, or the entry wording.
  sub?: Slot;
  place: Slot;
  date: Slot;
  code?: Slot;
  // The picture box, by its middle. `bare`: on a solid part.
  art: { x: number; y: number; w: number; h: number; bare?: boolean };
  // A solid stamp: everything but the draw is bare paper.
  solid?: boolean;
};

export const PAPER = "var(--stamp-paper, #f8efde)";

const Line = ({ d, w = 1.4, dash, bare }: { d: string; w?: number; dash?: string; bare?: boolean }) => (
  <path d={d} fill="none" stroke={bare ? PAPER : "currentColor"} strokeWidth={w} strokeDasharray={dash} strokeLinejoin="round" strokeLinecap={dash?.startsWith("0 ") ? "round" : undefined} />
);
const Solid = ({ d }: { d: string }) => <path d={d} fill="currentColor" fillRule="evenodd" />;

const n = (v: number) => String(Math.round(v * 10) / 10);
const circle = (r: number, cx = 100, cy = 100) => `M${n(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const ellipse = (rx: number, ry: number) => `M${100 - rx} 100a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const rect = (x: number, y: number, w: number, h: number, r = 0) =>
  r
    ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
    : `M${x} ${y}h${w}v${h}h${-w}z`;
// A regular polygon, or a star when a second radius is given.
const polygon = (sides: number, r: number, turn = 0, inner?: number) => {
  const count = inner ? sides * 2 : sides;
  return (
    Array.from({ length: count }, (_, i) => {
      const a = ((turn + (360 / count) * i) * Math.PI) / 180;
      const q = inner && i % 2 ? inner : r;
      return `${i ? "L" : "M"}${n(100 + q * Math.sin(a))} ${n(100 - q * Math.cos(a))}`;
    }).join("") + "z"
  );
};
const scallops = (count: number, r: number) => {
  const bump = n(((2 * Math.PI * r) / count) / 1.85);
  return (
    Array.from({ length: count + 1 }, (_, i) => {
      const a = (2 * Math.PI * i) / count;
      const at = `${n(100 + r * Math.sin(a))} ${n(100 - r * Math.cos(a))}`;
      return i ? `A${bump} ${bump} 0 0 1 ${at}` : `M${at}`;
    }).join("") + "z"
  );
};
const wave = (x: number, y: number, w: number, count: number, h = 4) => {
  const s = w / count;
  return `M${x} ${y}` + `q${n(s / 4)} ${-h} ${n(s / 2)} 0t${n(s / 2)} 0`.repeat(count);
};
// A plate with a bite out of each corner.
const plaque = (i: number, r: number) => {
  const [a, b] = [i, 200 - i];
  return `M${a + r} ${a}H${b - r}a${r} ${r} 0 0 0 ${r} ${r}V${b - r}a${r} ${r} 0 0 0 ${-r} ${r}H${a + r}a${r} ${r} 0 0 0 ${-r} ${-r}V${a + r}a${r} ${r} 0 0 0 ${r} ${-r}z`;
};
const drop = (k: number) =>
  `M100 ${3 + k * 1.7}C118 40 ${184 - k} 56 ${184 - k} 114C${184 - k} 164 146 ${195 - k} 100 ${195 - k}C54 ${195 - k} ${16 + k} 164 ${16 + k} 114C${16 + k} 56 82 40 100 ${3 + k * 1.7}z`;
// The arrow through a door that border stamps carry.
const Entry = ({ x, y, bare }: { x: number; y: number; bare?: boolean }) => (
  <Line d={`M${x - 3} ${y - 7}h10v14h-10M${x - 9} ${y}h11m-3-3l3 3l-3 3`} w={1.7} bare={bare} />
);

export const FRAMES: readonly Frame[] = [
  {
    id: "ring",
    draw: (<><Line d={circle(95)} w={4} /><Line d={circle(88)} /><Line d={circle(60)} w={1.6} /></>),
    name: { x: 100, y: 100, w: 206, size: 21, arc: { r: 67 } },
    sub: { x: 100, y: 61, w: 74, size: 10 },
    art: { x: 100, y: 97, w: 80, h: 56 },
    date: { x: 100, y: 139, w: 78, size: 13 },
    place: { x: 100, y: 100, w: 200, size: 15, arc: { r: 80, under: true } },
  },
  {
    id: "postmark",
    draw: (<>
      <Line d={circle(78, 81)} w={3} /><Line d={circle(56, 81)} />
      {[62, 77, 92, 107, 122, 137].map((y) => <Line key={y} d={wave(y === 62 || y === 137 ? 150 : 158, y, y === 62 || y === 137 ? 46 : 39, 2, 6)} w={2} />)}
    </>),
    name: { x: 81, y: 100, w: 180, size: 17, arc: { r: 61.5 } },
    sub: { x: 81, y: 61, w: 66, size: 9.5 },
    art: { x: 81, y: 96, w: 82, h: 54 },
    date: { x: 81, y: 134, w: 74, size: 12.5 },
    place: { x: 81, y: 100, w: 175, size: 13.5, arc: { r: 73.5, under: true } },
  },
  {
    id: "oval-tall",
    draw: (<><Line d={ellipse(81, 96)} w={3.6} /><Line d={ellipse(74, 89)} dash="3 3" /></>),
    name: { x: 100, y: 42, w: 98, size: 21, lines: 2, h: 26 },
    sub: { x: 100, y: 59, w: 112, size: 10.5 },
    art: { x: 100, y: 99, w: 116, h: 66 },
    place: { x: 100, y: 145, w: 114, size: 16 },
    date: { x: 100, y: 163, w: 88, size: 13.5 },
  },
  {
    id: "oval-wide",
    draw: (<><Line d={ellipse(97, 77)} w={4} /><Line d={ellipse(90, 70)} /></>),
    name: { x: 100, y: 55, w: 120, size: 21, lines: 2, h: 26 },
    sub: { x: 100, y: 71, w: 140, size: 10.5 },
    art: { x: 100, y: 101, w: 140, h: 48 },
    place: { x: 100, y: 136, w: 132, size: 15.5 },
    date: { x: 100, y: 153, w: 98, size: 13.5 },
  },
  {
    id: "scallop",
    draw: (<><Solid d={scallops(22, 88) + circle(81)} /><Line d={circle(76)} w={1.6} /></>),
    name: { x: 100, y: 48, w: 96, size: 20 },
    sub: { x: 100, y: 64, w: 112, size: 10.5 },
    art: { x: 100, y: 98, w: 122, h: 54 },
    place: { x: 100, y: 136, w: 120, size: 15.5 },
    date: { x: 100, y: 153, w: 92, size: 13.5 },
  },
  {
    id: "segments",
    draw: (<><Line d={circle(89)} w={12} dash="17 2.5 9 2 23 3 13 2 7 2.5" /><Line d={circle(78)} /><Solid d={rect(24, 117, 152, 24)} /></>),
    name: { x: 100, y: 100, w: 176, size: 19, arc: { r: 58.5 } },
    sub: { x: 100, y: 62, w: 78, size: 10 },
    art: { x: 100, y: 92, w: 100, h: 44 },
    date: { x: 100, y: 129, w: 138, size: 16, bare: true },
    place: { x: 100, y: 154, w: 104, size: 14 },
  },
  {
    id: "disc",
    draw: (<><Solid d={circle(96)} /><Line d={circle(89)} w={1.6} bare /></>),
    solid: true,
    name: { x: 100, y: 45, w: 118, size: 23 },
    sub: { x: 100, y: 62, w: 126, size: 10.5 },
    art: { x: 100, y: 99, w: 134, h: 58 },
    place: { x: 100, y: 144, w: 124, size: 16.5 },
    date: { x: 100, y: 162, w: 94, size: 13.5 },
  },
  {
    id: "octagon",
    draw: (<><Line d={polygon(8, 99, 22.5)} w={4} /><Line d={polygon(8, 91, 22.5)} /><Line d="M16 129H184" /></>),
    name: { x: 100, y: 39, w: 104, size: 21, lines: 2, h: 27 },
    sub: { x: 100, y: 56, w: 138, size: 10.5 },
    art: { x: 100, y: 95, w: 146, h: 58 },
    place: { x: 100, y: 143, w: 144, size: 16.5 },
    date: { x: 100, y: 163, w: 112, size: 15 },
  },
  {
    id: "hexagon",
    draw: (<><Solid d={polygon(6, 99) + polygon(6, 90)} /><Line d={polygon(6, 85)} /></>),
    name: { x: 100, y: 53, w: 98, size: 20 },
    sub: { x: 100, y: 68, w: 122, size: 10.5 },
    art: { x: 100, y: 99, w: 134, h: 48 },
    place: { x: 100, y: 135, w: 132, size: 15 },
    date: { x: 100, y: 151, w: 92, size: 13.5 },
  },
  {
    id: "arch",
    draw: (<><Line d="M22 193V84a78 78 0 0 1 156 0V193z" w={4} /><Line d="M30 185V85a70 70 0 0 1 140 0V185z" /><Line d="M30 146H170" /></>),
    code: { x: 100, y: 34, w: 60, size: 13 },
    name: { x: 100, y: 56, w: 114, size: 21, lines: 2, h: 28 },
    sub: { x: 100, y: 74, w: 128, size: 10.5 },
    art: { x: 100, y: 112, w: 132, h: 58 },
    place: { x: 100, y: 158, w: 132, size: 15 },
    date: { x: 100, y: 175, w: 124, size: 13.5 },
  },
  {
    id: "shield",
    draw: (<>
      <Line d="M22 8H178V120Q178 168 100 195Q22 168 22 120z" w={4} /><Line d="M30 16H170V119Q170 160 100 186Q30 160 30 119z" /><Solid d={rect(30, 16, 140, 35)} />
    </>),
    name: { x: 100, y: 34, w: 126, size: 24, lines: 2, h: 29, bare: true },
    sub: { x: 100, y: 62, w: 130, size: 11 },
    art: { x: 100, y: 101, w: 132, h: 64 },
    place: { x: 100, y: 146, w: 116, size: 15 },
    date: { x: 100, y: 163, w: 82, size: 13 },
  },
  {
    id: "ticket",
    draw: (<>
      <Line d="M7 36H193V86a14 14 0 0 0 0 28V164H7V114a14 14 0 0 0 0-28z" w={4} /><Line d="M146 42V160" w={2} dash="1 6" /><Entry x={168} y={148} />
    </>),
    name: { x: 78, y: 55, w: 122, size: 22, lines: 2, h: 26 },
    sub: { x: 78, y: 71, w: 118, size: 10.5 },
    art: { x: 80, y: 101, w: 104, h: 46 },
    place: { x: 78, y: 135, w: 126, size: 14.5 },
    date: { x: 78, y: 152, w: 122, size: 13.5 },
    code: { x: 165, y: 90, w: 78, size: 27, turn: -90 },
  },
  {
    id: "perforated",
    draw: (<><Line d={rect(19, 6, 162, 188)} w={7} dash="0 11.667" /><Line d={rect(29, 16, 142, 168)} w={2} /><Solid d={rect(29, 146, 142, 38)} /></>),
    name: { x: 100, y: 34, w: 130, size: 22, lines: 3, h: 34 },
    sub: { x: 100, y: 52, w: 130, size: 11 },
    art: { x: 100, y: 101, w: 130, h: 78 },
    place: { x: 100, y: 157, w: 132, size: 15, bare: true },
    date: { x: 100, y: 173, w: 128, size: 13.5, bare: true },
  },
  {
    id: "triangle",
    draw: (<><Line d="M100 8L196 176H4z" w={4.5} /><Line d="M100 26L181 167.500H19z" /></>),
    art: { x: 100, y: 76, w: 62, h: 44 },
    name: { x: 100, y: 111, w: 86, size: 19 },
    sub: { x: 100, y: 126, w: 100, size: 10.5 },
    place: { x: 100, y: 141, w: 122, size: 14 },
    date: { x: 100, y: 157, w: 138, size: 13.5 },
  },
  {
    id: "diamond",
    draw: (<><Line d="M100 5L195 100L100 195L5 100z" w={4.5} /><Solid d="M14 79H186L198 99.500L186 120H14L2 99.500z" /></>),
    art: { x: 100, y: 56, w: 72, h: 42 },
    name: { x: 100, y: 93, w: 162, size: 21, lines: 2, h: 24, bare: true },
    date: { x: 100, y: 111, w: 150, size: 13.5, bare: true },
    place: { x: 100, y: 131, w: 108, size: 14.5 },
    sub: { x: 100, y: 146, w: 80, size: 10 },
    code: { x: 100, y: 163, w: 36, size: 12 },
  },
  {
    id: "star",
    draw: (<><Solid d={polygon(8, 99, 0, 81) + polygon(8, 89, 0, 73)} /><Line d={polygon(8, 84, 0, 68)} /></>),
    name: { x: 100, y: 52, w: 92, size: 19 },
    sub: { x: 100, y: 67, w: 104, size: 10.5 },
    art: { x: 100, y: 98, w: 118, h: 50 },
    place: { x: 100, y: 134, w: 108, size: 14.5 },
    date: { x: 100, y: 151, w: 92, size: 13.5 },
  },
  {
    id: "stepped",
    draw: (<>
      <Line d="M58 7H142V34H168V60H193V140H168V166H142V193H58V166H32V140H7V60H32V34H58z" w={4.5} />
      <Line d="M65 14.500H135V41.500H160.500V67.500H185.500V132.500H160.500V158.500H135V185.500H65V158.500H39.500V132.500H14.500V67.500H39.500V41.500H65z" />
      <Entry x={101} y={175} />
    </>),
    code: { x: 100, y: 29, w: 60, size: 15 },
    name: { x: 100, y: 55, w: 110, size: 20, lines: 2, h: 25 },
    sub: { x: 100, y: 74, w: 156, size: 10.5 },
    art: { x: 100, y: 102, w: 158, h: 46 },
    place: { x: 100, y: 135.5, w: 112, size: 13.5 },
    date: { x: 100, y: 149, w: 100, size: 12.5 },
  },
  {
    id: "plaque",
    draw: (<><Line d={plaque(12, 20)} w={3.6} /><Line d={plaque(18, 19)} w={1.2} /><Solid d={rect(12, 132, 176, 25)} /></>),
    name: { x: 100, y: 42, w: 118, size: 22, lines: 3, h: 34 },
    sub: { x: 100, y: 61, w: 146, size: 11 },
    art: { x: 100, y: 99, w: 146, h: 58 },
    place: { x: 100, y: 144.5, w: 160, size: 16.5, bare: true },
    date: { x: 100, y: 169, w: 116, size: 14.5 },
  },
  {
    id: "hills",
    draw: (<>
      <Line d={rect(29, 5, 142, 190, 17)} w={4} />
      <Solid d="M31 172L49 160L63 169L83 155L97 166L106 160L122 168L140 157L154 167L169 158V180a13 13 0 0 1-13 13H44a13 13 0 0 1-13-13z" />
    </>),
    art: { x: 100, y: 58, w: 122, h: 84 },
    name: { x: 100, y: 115, w: 126, size: 22, lines: 2, h: 27 },
    sub: { x: 100, y: 131, w: 126, size: 10.5 },
    date: { x: 100, y: 146, w: 122, size: 14 },
    place: { x: 100, y: 181, w: 118, size: 14, bare: true },
  },
  {
    id: "card",
    draw: (<><Line d={rect(5, 30, 190, 140, 8)} w={4} /><Solid d={rect(5, 30, 66, 140)} /><Line d="M80 88H186" /><Entry x={134} y={151} /></>),
    art: { x: 38, y: 90, w: 56, h: 104, bare: true },
    code: { x: 38, y: 156, w: 52, size: 15, bare: true },
    name: { x: 133, y: 54, w: 106, size: 24, lines: 2, h: 32 },
    sub: { x: 133, y: 75, w: 104, size: 10.5 },
    place: { x: 133, y: 104, w: 106, size: 17, lines: 2, h: 24 },
    date: { x: 133, y: 128, w: 106, size: 15 },
  },
  {
    id: "ribbon",
    draw: (<>
      <Line d={circle(90, 100, 94)} w={3.6} /><Line d={circle(84, 100, 94)} w={1.2} dash="1.500 3" />
      <Solid d="M0 112L18 108V136H0L8 124zM200 112L182 108V136H200L192 124z" />
      <path d="M12 96H188V128H12z" fill={PAPER} /><Solid d="M14 98H186V126H14z" />
    </>),
    sub: { x: 100, y: 34, w: 96, size: 10.5 },
    art: { x: 100, y: 68, w: 126, h: 50 },
    name: { x: 100, y: 112.5, w: 160, size: 22, lines: 2, h: 25, bare: true },
    place: { x: 100, y: 141, w: 120, size: 15 },
    date: { x: 100, y: 158, w: 92, size: 13.5 },
  },
  {
    id: "tag",
    draw: (<>
      <Line d="M68 5H132L168 41V185a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V41z" w={4} /><Line d="M71 12H129L161 44V184a4 4 0 0 1-4 4H43a4 4 0 0 1-4-4V44z" />
      <Line d={circle(8, 100, 27)} w={3} /><Line d="M39 145H161" />
    </>),
    name: { x: 100, y: 57, w: 114, size: 22, lines: 2, h: 30 },
    sub: { x: 100, y: 75, w: 114, size: 10.5 },
    art: { x: 100, y: 111, w: 114, h: 56 },
    place: { x: 100, y: 158, w: 114, size: 15.5 },
    date: { x: 100, y: 175, w: 114, size: 13.5 },
  },
  {
    id: "pennant",
    draw: (<><Line d="M5 32H196L172 100L196 168H5z" w={3.6} /><Line d="M11 38H187.500L165.500 100L187.500 162H11z" w={1.2} /><Line d="M18 84H168" /></>),
    name: { x: 92, y: 54, w: 150, size: 23, lines: 2, h: 30 },
    sub: { x: 92, y: 74, w: 146, size: 10.5 },
    art: { x: 54, y: 123, w: 72, h: 66 },
    place: { x: 129, y: 107, w: 70, size: 15, lines: 2, h: 24 },
    date: { x: 129, y: 131, w: 72, size: 13 },
    code: { x: 133, y: 150, w: 60, size: 11 },
  },
  {
    id: "pin",
    draw: (<><Line d={drop(0)} w={3.6} /><Line d={drop(7)} /></>),
    art: { x: 100, y: 78, w: 96, h: 62 },
    name: { x: 100, y: 125, w: 138, size: 21, lines: 2, h: 25 },
    sub: { x: 100, y: 141, w: 128, size: 10.5 },
    place: { x: 100, y: 156, w: 112, size: 14.5 },
    date: { x: 100, y: 172, w: 84, size: 12.5 },
  },
];

// Second and later visits: small, only what changed. `greeting` holds "Back
// in", `count` which visit it was.
export type ReturnFrame = Omit<Frame, "sub" | "code"> & { greeting: Slot; count: Slot };

export const RETURN_FRAMES: readonly ReturnFrame[] = [
  {
    id: "pill",
    draw: (<><Line d={rect(8, 52, 184, 96, 48)} w={3} /><Line d={rect(14, 58, 172, 84, 42)} w={1.1} /></>),
    art: { x: 46, y: 92, w: 40, h: 40 },
    count: { x: 47, y: 124, w: 38, size: 15 },
    greeting: { x: 122, y: 71, w: 90, size: 11 },
    name: { x: 122, y: 89, w: 104, size: 20, lines: 2, h: 22 },
    date: { x: 122, y: 110, w: 100, size: 14 },
    place: { x: 118, y: 127, w: 90, size: 13 },
  },
  {
    id: "square",
    draw: (<><Line d={rect(32, 32, 136, 136, 8)} w={3} /><Line d={rect(38, 38, 124, 124, 4)} w={1.1} /><Line d="M46 126H154" w={1.2} /></>),
    greeting: { x: 100, y: 51, w: 104, size: 11 },
    name: { x: 100, y: 69, w: 114, size: 21, lines: 2, h: 24 },
    art: { x: 72, y: 104, w: 56, h: 38 },
    count: { x: 130, y: 104, w: 48, size: 26 },
    date: { x: 100, y: 136, w: 112, size: 13.5 },
    place: { x: 100, y: 151, w: 112, size: 13 },
  },
  {
    id: "strip",
    draw: (<><Line d="M6 58H194V90a10 10 0 0 0 0 20V142H6V110a10 10 0 0 0 0-20z" w={3} /><Line d="M62 63V139" w={1.8} dash="1 5" /></>),
    art: { x: 37, y: 84, w: 38, h: 34 },
    count: { x: 38, y: 121, w: 38, size: 17 },
    greeting: { x: 125, y: 71, w: 110, size: 11 },
    name: { x: 125, y: 88, w: 112, size: 20, lines: 2, h: 22 },
    place: { x: 125, y: 109, w: 112, size: 14 },
    date: { x: 125, y: 126, w: 112, size: 14 },
  },
  {
    id: "coin",
    draw: (<><Line d={circle(72)} w={3} /><Line d={circle(67)} w={4} dash="1.200 4" /><Line d="M42 101H158" w={1.2} /></>),
    greeting: { x: 100, y: 64, w: 70, size: 11 },
    name: { x: 100, y: 84, w: 112, size: 21, lines: 2, h: 25 },
    art: { x: 100, y: 48, w: 28, h: 18 },
    date: { x: 100, y: 113, w: 112, size: 14.5 },
    place: { x: 100, y: 130, w: 98, size: 13.5 },
    count: { x: 100, y: 149, w: 60, size: 16 },
  },
  {
    id: "lozenge",
    draw: (<><Line d="M5 100L40 50H160L195 100L160 150H40z" w={3} /><Line d="M13 100L43.500 56H156.500L187 100L156.500 144H43.500z" w={1.1} /><Solid d="M24 82H176L186 95L178 108H22L14 95z" /></>),
    greeting: { x: 100, y: 71, w: 60, size: 11 },
    art: { x: 58, y: 70, w: 26, h: 20 },
    count: { x: 144, y: 70, w: 34, size: 17 },
    name: { x: 100, y: 95.5, w: 146, size: 20, lines: 2, h: 23, bare: true },
    date: { x: 100, y: 119, w: 124, size: 14.5 },
    place: { x: 100, y: 135, w: 108, size: 13 },
  },
];
