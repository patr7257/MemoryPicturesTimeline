// The hand drawn picture on a country's stamp, by motif key. Each is drawn in
// one ink in a box 100 wide with the ground at y = 78 (up to 92 for water).
//
// To add one: draw it here, then set its key as "motif" in
// src/lib/passport/stamp-catalog.json. Nothing else changes.

// "fill" and "line" print ink; "cut" and "scratch" leave paper inside ink.
export type Mark = readonly [kind: "fill" | "line" | "cut" | "scratch", path: string, width?: number];
export type Motif = readonly Mark[];

const f = (n: number) => String(Math.round(n * 10) / 10);
const fill = (d: string): Mark => ["fill", d];
const line = (d: string, width = 2.4): Mark => ["line", d, width];
const cut = (d: string): Mark => ["cut", d];
const scratch = (d: string, width = 2): Mark => ["scratch", d, width];

const each = (values: readonly number[], draw: (v: number, i: number) => string) => values.map(draw).join("");
const disc = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0z`;
const box = (x: number, y: number, w: number, h: number) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
// A door or window with a round top, standing on y.
const arch = (x: number, y: number, w: number, h: number) =>
  `M${f(x)} ${f(y)}v${f(w / 2 - h)}a${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(w)} 0v${f(h - w / 2)}z`;
const waves = (x: number, y: number, n: number, w = 12, h = 4) =>
  `M${x} ${y}` + `q${w / 4} ${-h} ${w / 2} 0t${w / 2} 0`.repeat(n);
const sea = (y = 86): Mark => line(waves(2, y, 8), 2);
const ground = (from = 4, to = 96): Mark => line(`M${from} 78H${to}`, 2);

const pine = (x: number, y: number, h: number): Mark => {
  const k = (...n: number[]) => n.map((v) => f(v * h)).join(" ");
  return fill(
    `M${x} ${y - h}l${k(0.2, 0.36)}h${k(-0.09)}l${k(0.17, 0.28)}h${k(-0.1)}l${k(0.16, 0.26)}h${k(-0.68)}l${k(0.16, -0.26)}h${k(-0.1)}l${k(0.17, -0.28)}h${k(-0.09)}z`,
  );
};
const palm = (x: number, top: number, base = 78, lean = 0): Mark[] => [
  line(`M${x + lean} ${base}Q${x + lean * 0.2 + 2} ${(base + top) / 2} ${x} ${top}`, 2.8),
  line(
    `M${x} ${top}q-10-8-15 4M${x} ${top}q10-8 15 4M${x} ${top}q-5-13-13-9M${x} ${top}q5-13 13-9M${x} ${top}q-9 1-9 11M${x} ${top}q9 1 9 11`,
    2.5,
  ),
];
// Flat topped tree of the savanna.
const acacia = (x: number, base: number, h: number, w: number): Mark[] => {
  const top = base - h;
  return [
    fill(`M${f(x - w / 2)} ${f(top + 9)}Q${f(x - w / 3)} ${top} ${x} ${top}T${f(x + w / 2)} ${f(top + 9)}Q${x} ${f(top + 5)} ${f(x - w / 2)} ${f(top + 9)}z`),
    line(`M${x} ${base}V${f(top + h * 0.55)}L${f(x - w * 0.28)} ${f(top + 7)}M${x} ${f(top + h * 0.55)}L${f(x + w * 0.28)} ${f(top + 7)}M${x} ${f(top + h * 0.6)}V${f(top + 5)}`, 2),
  ];
};
// Four sails on a hub, with their lattice.
const sails = (cx: number, cy: number, len: number, turn: number): Mark => {
  let d = "";
  for (let i = 0; i < 4; i++) {
    const a = ((turn + i * 90) * Math.PI) / 180;
    const at = (along: number, out: number) =>
      `${f(cx + Math.cos(a) * along - Math.sin(a) * out)} ${f(cy + Math.sin(a) * along + Math.cos(a) * out)}`;
    d += `M${cx} ${cy}L${at(len, 0)}L${at(len, len * 0.24)}L${at(len * 0.28, len * 0.24)}L${at(len * 0.28, 0)}`;
    for (const k of [0.46, 0.64, 0.82]) d += `M${at(len * k, 0)}L${at(len * k, len * 0.24)}`;
  }
  return line(d, 1.7);
};
const balloon = (x: number, y: number, r: number): Mark[] => [
  fill(`M${f(x - r)} ${y}C${f(x - r)} ${f(y - r * 1.35)} ${f(x + r)} ${f(y - r * 1.35)} ${f(x + r)} ${y}Q${f(x + r * 0.8)} ${f(y + r * 0.7)} ${f(x + r * 0.28)} ${f(y + r * 1.15)}H${f(x - r * 0.28)}Q${f(x - r * 0.8)} ${f(y + r * 0.7)} ${f(x - r)} ${y}z`),
  scratch(`M${f(x - r * 0.2)} ${f(y + r)}Q${f(x - r * 0.75)} ${y} ${f(x - r * 0.15)} ${f(y - r)}M${f(x + r * 0.2)} ${f(y + r)}Q${f(x + r * 0.75)} ${y} ${f(x + r * 0.15)} ${f(y - r)}`, r * 0.13),
  fill(box(x - r * 0.24, y + r * 1.4, r * 0.48, r * 0.36)),
  line(`M${f(x - r * 0.2)} ${f(y + r * 1.1)}V${f(y + r * 1.45)}M${f(x + r * 0.2)} ${f(y + r * 1.1)}V${f(y + r * 1.45)}`, 1.2),
];
const blossom = (x: number, y: number, s: number): Mark[] => [
  fill(
    each([0, 1, 2, 3, 4], (i) => {
      const a = ((i * 72 - 90) * Math.PI) / 180;
      return disc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.72);
    }),
  ),
  cut(disc(x, y, s * 0.42)),
];
// The steel fan of a Singapore supertree.
const supertree = (x: number, top: number, w: number): Mark[] => [
  fill(`M${x - 3} 78Q${x - 1.5} ${top + 26} ${f(x - w * 0.22)} ${top + 8}H${f(x + w * 0.22)}Q${x + 1.5} ${top + 26} ${x + 3} 78z`),
  line(
    each([-0.5, -0.36, -0.2, 0, 0.2, 0.36, 0.5], (k) => `M${x} ${top + 20}Q${f(x + w * k * 0.4)} ${top + 8} ${f(x + w * k)} ${f(top + Math.abs(k) * 5)}`) +
      `M${f(x - w / 2)} ${f(top + 2.5)}Q${x} ${top - 4} ${f(x + w / 2)} ${f(top + 2.5)}`,
    1.6,
  ),
];

export const MOTIFS: Record<string, Motif> = {
  // Europe
  lighthouse: [
    fill("M41 78L45 28H57L61 78Z"), scratch("M42.5 60L60 54M44 44L59 39", 5),
    fill("M43 26h16v-3H43zM46 21h10v-9H46zM44 12L51 5L58 12Z"),
    line("M38 15L18 9M38 19L16 21M64 15L84 9M64 19L86 21", 2),
    line("M22 78q10-9 20 0M60 78q12-7 22 0", 2), sea(),
  ],
  skiing: [
    line("M2 78L34 24L50 50L62 34L98 78", 2.6),
    fill("M34 24L23 43l6-3 5 5 5-5 5 3zM62 34L54 45l5-1 3 3 4-3 5 1z"),
    pine(18, 80, 26), pine(82, 80, 30), pine(70, 80, 20),
    line("M36 78C46 70 34 64 44 56M42 79C52 71 40 65 49 57", 1.8),
  ],
  fjord: [
    line("M0 52L18 22L32 44L48 10L72 46L82 32L100 54"),
    fill("M48 10L40 24l5-2 4 4 4-4 5 1zM18 22L13 31l5-1 4 1z"),
    fill(each([8, 29, 50, 71], (x, i) => `M${x} 78V${58 - (i % 2) * 4}l10-10 10 10V78Z`)),
    cut(each([8, 29, 50, 71], (x, i) => {
      const y = 62 - (i % 2) * 2;
      return box(x + 4, y, 4, 5) + box(x + 12, y, 4, 5) + box(x + 8, 71, 4, 7);
    })),
    sea(),
  ],
  gate: [
    fill("M12 73h76v5H12zM15 28h70v9H15zM27 18h46v8H27z"),
    fill(each([18, 30.5, 42, 53.5, 65, 77], (x) => box(x, 39, 6, 32))),
    fill("M42 16l3-7h10l3 7z"), line("M46 8q4-5 8 0", 1.8),
  ],
  eiffel: [
    fill("M48 6h4C53 40 60 62 76 78H63C59 68 55 64 50 64S41 68 37 78H24C40 62 47 40 48 6Z"),
    scratch("M42 36H58M36 54H64", 3), line("M50 6V0", 2), ground(10, 90),
  ],
  molinos: [
    fill("M14 78L16 50H36L38 78Z"), fill("M13 47L26 32L39 47Z"), cut(arch(23, 78, 6, 10)), sails(26, 46, 20, 20),
    fill("M56 74L58 40H84L86 74Z"), fill("M54 37L71 18L88 37Z"), cut(arch(67, 74, 8, 13) + box(63, 48, 4, 5) + box(75, 48, 4, 5)), sails(71, 34, 29, 38),
    line("M2 80Q28 76 50 78T98 75", 2.4),
  ],
  colosseum: [
    fill("M8 78V38Q36 24 72 29L74 46Q86 48 92 54V78Z"),
    cut([0, 1, 2].map((row) => each([0, 1, 2, 3, 4, 5, 6], (i) => (row === 0 && i > 4 ? "" : arch(13 + i * 11, 74 - (2 - row) * 14.5, 6.5, 10)))).join("")),
    ground(2, 98),
  ],
  temple: [
    fill("M12 28L50 8L88 28Z"), scratch("M30 24.5L50 14L70 24.5Z", 1.6),
    fill(box(12, 30, 76, 6) + each([16, 28.6, 41.2, 53.8, 66.4, 79], (x) => box(x - 1, 38, 7, 3) + box(x, 41, 5, 27) + box(x - 1, 66, 7, 3))),
    fill("M10 70H90V73H10ZM6 75H94V78H6Z"), line("M2 84q8-5 16 0M82 84q8-5 16 0", 2),
  ],
  bigben: [
    fill("M39 24L50 2L61 24Z"), fill("M40 27H60V78H40Z"), cut(disc(50, 38, 7.5)), line("M50 34V38L53 40", 1.8),
    scratch("M45 52V74M50 52V74M55 52V74"),
    fill("M64 54H94V78H64ZM64 54l3-6 3 6zM76 54l3-6 3 6zM88 54l3-6 3 6z"),
    scratch("M69 60V72M76 60V72M83 60V72M89 60V72", 2.4),
    line("M6 78H34M10 78a9 9 0 0 1 18 0", 2.2), line(waves(2, 86, 8), 2),
  ],
  tram: [
    line("M2 86L98 74"),
    fill("M14.700 34.500Q14 28 20 27.500L73.500 21Q79.500 20.500 80.300 26.500L85.500 66L19.500 74Z"),
    cut("M21 36L31 34.800L33 50.600L23 51.800ZM34 34.400L44 33.200L46 49L36 50.200ZM47 32.800L57 31.600L59 47.400L49 48.600ZM60 31.200L74 29.500L76 45.300L62 47Z"),
    scratch("M18 59L84 51"), fill("M24 24L70 18.500L70.500 22L24.500 27.500Z"), line("M46 21L56 6M50 7H62", 2),
    fill(disc(35, 76, 5.5) + disc(69, 72, 5.5)), cut(disc(77, 58, 3)),
  ],
  shamrock: [
    fill("M50 44C42 38 28 34 28 22C28 10 44 8 50 20C56 8 72 10 72 22C72 34 58 38 50 44Z"),
    fill("M48 47C44 57 42 72 30 74C17 76 13 60 23 54C11 48 18 34 30 38C39 41 43 45 48 47Z"),
    fill("M52 47C56 57 58 72 70 74C83 76 87 60 77 54C89 48 82 34 70 38C61 41 57 45 52 47Z"),
    scratch("M50 38V24M42 51L28 55M58 51L72 55", 1.8), line("M50 46Q50 70 60 84", 3.6),
  ],
  volcano: [
    fill("M6 78L38 44L44 47L50 43L56 47L62 44L94 78Z"), scratch("M44 48L40 60L45 66L41 78M55 48L58 58L54 66L60 78", 2.4),
    line("M50 38V24M43 38Q40 28 33 26M57 38Q60 28 67 26", 3),
    fill(disc(30, 18, 2.4) + disc(50, 15, 3) + disc(70, 18, 2.4) + disc(41, 14, 1.8) + disc(60, 12, 1.8)),
    line("M2 14Q14 0 26 8M74 8Q86 0 98 14", 2), sea(),
  ],
  cablecar: [
    line("M2 78L28 38L46 62L68 32L98 78"), fill("M28 38L18 53l6-2 4 4 5-4 5 1zM68 32L57 48l6-2 5 5 5-5 6 2z"),
    line("M0 18L100 4", 2), line("M44 12V26", 2.6),
    cut("M23 23H65V66H23Z"), fill("M32 26H56Q62 26 62 32V44Q62 50 56 50H32Q26 50 26 44V32Q26 26 32 26Z"),
    cut(box(30, 31, 8, 9) + box(40, 31, 8, 9) + box(50, 31, 8, 9)), pine(12, 80, 18), pine(86, 80, 20),
  ],
  matterhorn: [
    fill("M4 74L32 42L42 14Q47 4 55 11L62 32L96 74Z"),
    scratch("M44 16L40 30L46 38L38 50L43 60M56 16L55 30L62 40L60 52", 2.2),
    cut("M50 82V62L46 63L70 44L94 63L90 62V82Z"),
    fill("M50 61L70 47L90 61L88 64L70 52L52 64ZM56 63L70 54L84 63V79H56Z"),
    cut(box(60, 63, 5, 5) + box(68, 63, 5, 5) + box(76, 63, 5, 5) + box(67, 71, 7, 8)), pine(22, 80, 22), pine(36, 80, 16), ground(4, 96),
  ],
  sail: [
    fill("M12 64H90L80 76H24Z"), line("M50 64V2"), fill("M47 6V58H18Z"), line("M54 14V58H82Z"),
    line(waves(2, 84, 8), 2.2), line(waves(14, 91, 6), 2),
  ],
  bridge: [
    fill("M10 56V24H28V56ZM8 22L12 12L19 0L26 12L30 22Z"), cut(arch(15, 56, 8, 14) + box(17, 28, 4, 6)),
    fill("M74 56V34H88V56ZM72 32L81 14L90 32Z"), cut(arch(78, 56, 6, 11)),
    fill("M0 54H100V78H0Z"), cut(arch(6, 78, 20, 17) + arch(32, 78, 20, 17) + arch(58, 78, 20, 17) + arch(84, 78, 20, 17)),
    fill(each([36, 48, 60], (x) => box(x, 46, 3, 8) + disc(x + 1.5, 45, 2.2))), sea(),
  ],
  gables: [
    fill("M4 78V34H8V28H12V22H20V28H24V34H28V78Z"), fill("M30 78V32L41 14L52 32V78Z"),
    fill("M54 78V36Q54 30 58 28Q58 20 64 18Q70 20 70 28Q74 30 74 36V78Z"), fill("M76 78V38L86 24L96 38V78Z"),
    cut(each([0, 1, 2], (row) => {
      const y = 38 + row * 12;
      return box(8, y, 5, 7) + box(19, y, 5, 7) + box(34, y, 5, 7) + box(43, y, 5, 7) + box(58, y, 4, 7) + box(66, y, 4, 7) + box(80, y + 2, 4, 6) + box(88, y + 2, 4, 6);
    })),
    line("M0 80H100", 2.4),
  ],
  windmill: [
    fill("M36 78L41 42H59L64 78Z"), fill("M39 40Q50 24 61 40Z"), fill("M30 60H70V63H30Z"),
    cut(arch(46, 78, 8, 11) + box(47, 48, 6, 6)), sails(50, 36, 34, 32),
    line("M10 78V70M10 70q-4-2-3-7l3 3 3-3q1 5-3 7M20 78V72M20 72q-4-2-3-7l3 3 3-3q1 5-3 7M80 78V72M80 72q-4-2-3-7l3 3 3-3q1 5-3 7M90 78V70M90 70q-4-2-3-7l3 3 3-3q1 5-3 7", 1.9),
    line(waves(2, 86, 8), 2),
  ],
  belfry: [
    fill("M36 78V40H64V78Z"), fill("M34 40V34H38V37H43V34H48V37H52V34H57V37H62V34H66V40Z"),
    fill("M41 35V16H59V35ZM39 16L43 8H57L61 16ZM46 8V2H54V8Z"), cut(arch(44, 33, 5, 12) + arch(51, 33, 5, 12) + disc(50, 49, 6)), line("M50 46V49H53", 1.5),
    cut(arch(45, 78, 10, 15)), fill("M8 78V58H34V78ZM66 78V58H92V78Z"), fill("M6 56L12 48H34V56ZM66 56V48H88L94 56Z"),
    cut(each([12, 20, 27, 69, 77, 84], (x) => arch(x, 73, 4.5, 10))), ground(2, 98),
  ],
  cabin: [
    fill("M26 54L50 34L74 54H69V74H31V54Z"), cut("M37 57h9v8h-9zM54 57h9v17h-9z"), fill("M60 34h5v11l-5-4z"),
    pine(12, 76, 46), pine(88, 76, 52), pine(76, 76, 26), line(waves(4, 82, 8), 2), line("M28 88H72", 2), line(disc(30, 18, 7), 2.2),
  ],
  citywall: [
    fill("M10 78V38H34V78ZM6 36L22 6L38 36Z"), fill("M66 78V46H86V78ZM62 44L76 18L90 44Z"),
    fill("M34 78V56H37V52H42V56H47V52H52V56H57V52H62V56H66V78Z"), cut(arch(44, 78, 12, 16)),
    cut(box(20, 44, 4, 8) + box(14, 58, 4, 7) + box(26, 58, 4, 7) + box(74, 52, 4, 8) + box(74, 66, 4, 6)),
    line("M22 6V0L30 2.500L22 5M76 18V11L83 13.500L76 16", 1.6), ground(),
  ],
  dunes: [
    pine(16, 64, 50), pine(34, 66, 38), pine(4, 66, 26), fill("M0 62Q24 52 50 66T100 72V80H0Z"),
    scratch("M10 70Q30 62 50 72M26 76Q40 71 54 77", 1.8), line(disc(74, 30, 10), 2.4),
    line("M74 14V9M74 51V46M58 30H53M95 30H90M63 19L59 15M85 19L89 15M63 41L59 45M85 41L89 45", 2),
    line("M56 58q4-5 7 0q3-5 7 0", 1.8), sea(),
  ],
  chainbridge: [
    fill("M22 78V28H36V78ZM64 78V28H78V78ZM19 22H39V27H19ZM61 22H81V27H61Z"),
    cut(arch(25.5, 56, 7, 20) + arch(67.500, 56, 7, 20)), line("M0 52Q14 46 29 24Q50 66 71 24Q86 46 100 52", 2.6),
    line(each([6, 14, 42, 50, 58, 86, 94], (x) => `M${x} ${x === 50 ? 45 : x === 42 || x === 58 ? 42 : x === 14 || x === 86 ? 44 : 50}V58`), 1.5),
    fill("M0 58H100V63H0Z"), sea(84), line(waves(14, 91, 6), 2),
  ],
  luzzu: [
    fill("M4 46Q8 70 22 74H78Q92 70 96 42L88 47Q50 62 12 51Z"), scratch("M9 58Q50 70 92 54", 2.6),
    cut("M80 54Q85 49 90 51Q87 57 80 54Z"), fill(disc(85.5, 52.5, 1.3)),
    line("M44 56V10M44 14L70 46M44 14L18 48", 2.2), fill("M50 40H66V54H50Z"), cut(box(53, 43, 4, 5) + box(60, 43, 4, 5)),
    line(waves(2, 82, 8), 2.2), line(waves(14, 90, 6), 2),
  ],
  seastacks: [
    fill("M18 78Q20 56 28 44Q36 30 46 30Q58 34 62 52L68 78Z"), fill("M70 78Q72 62 80 58Q88 62 92 78Z"),
    scratch("M42 36Q38 48 42 58M52 44Q54 56 50 68M80 64Q78 70 80 76", 2),
    line("M66 40a14 14 0 0 1 28 0M80 20V13M61 26L56 21M99 26L104 21", 2.2), line("M8 22q5-6 9 0q4-6 9 0", 2), sea(84), line(waves(14, 91, 6), 2),
  ],
  matryoshka: [
    fill("M50 4C64 4 70 14 69 24C68 32 78 40 78 56C78 72 68 80 50 80S22 72 22 56C22 40 32 32 31 24C30 14 36 4 50 4Z"),
    cut(disc(50, 22, 11.5)), fill("M39 20Q42 10 50 12Q58 10 61 20Q54 14 50 14Q46 14 39 20Z"), fill(disc(46, 21, 1.2) + disc(54, 21, 1.2)), line("M47 27q3 2.500 6 0", 1.4),
    scratch("M31 36Q50 48 69 36M50 41V46", 2), cut(each([0, 1, 2, 3, 4], (i) => disc(50 + 8 * Math.sin((i * 72 * Math.PI) / 180), 59 - 8 * Math.cos((i * 72 * Math.PI) / 180), 4.6))),
    fill(disc(50, 59, 3.2)), scratch("M36 68Q34 60 38 54M64 68Q66 60 62 54", 1.8),
  ],
  turfhouses: [
    line("M0 50L20 30L30 40L46 12L56 20L70 16L100 52"), line("M46 12L44 30M56 20L58 32M70 16L74 34", 1.8),
    fill("M4 60Q18 44 32 60ZM36 58Q51 40 66 58ZM70 60Q83 46 96 60Z"),
    line("M10 54l-2-4M18 51v-5M26 54l2-4M43 51l-2-4M51 48v-5M59 51l2-4M77 55l-1-4M84 53v-4M90 55l2-3", 1.8),
    fill("M7 62H29V78H7ZM40 60H62V78H40ZM73 62H93V78H73Z"),
    cut(box(11, 66, 5, 5) + box(20, 66, 5, 12) + box(44, 65, 5, 5) + box(53, 65, 5, 13) + box(77, 66, 5, 5) + box(85, 66, 4, 12)), sea(),
  ],

  // The Americas
  skyline: [
    fill("M4 78V52H14V40H24V58H30V34H34V28H40V78ZM42 78V26H45V16H48L50 0L52 16H55V26H58V78ZM60 78V44L70 36V78ZM72 78V54H82V46H90V78Z"),
    scratch("M9 58V70M19 48V72M35 38V70M47 32V72M53 32V72M65 48V72M77 60V72M86 52V72", 2.2), sea(),
  ],
  rockies: [
    fill("M2 58L30 14L44 34L58 8L98 58Z"), scratch("M30 14L24 30l6 4-4 8M58 8L52 24l8 6-6 10 8 6M44 34l6 10", 2.2),
    line("M4 64H96M16 70H84M30 76H70"), pine(14, 66, 26), pine(26, 66, 20), pine(86, 66, 28),
  ],
  steppyramid: [
    fill("M42 20H58V30H42ZM38 32H62V40H38ZM31 42H69V50H31ZM24 52H76V60H24ZM17 62H83V69H17ZM10 71H90V78H10Z"),
    cut(box(47, 23, 6, 7)), cut("M45.500 32H54.500L58 78H42Z"), line("M44 78L47 32M56 78L53 32M46 38H54M45.500 44H54.500M45 50H55M45 56H55M44.500 62H55.500M44 68H56M44 74H56", 1.6),
    line("M6 78V50M6 66H0V58M6 62H12V54M94 78V46M94 64H88V56M94 60H100V52", 3.4), ground(0, 100),
  ],
  oldcar: [
    ...palm(80, 24, 60, 4), ...palm(18, 34, 58, -3),
    cut("M4 72V52L14 47H26L36 34H64L74 47L94 50L97 72Z"),
    fill("M6 68Q4 56 10 52L28 50L37 38Q38 36 41 36H61Q64 36 66 38L75 50L90 52Q95 54 95 68L92 70H8Z"),
    cut("M33 50L41 40H50V50ZM53 50V40H61L70 50Z"), scratch("M8 58H30M70 58H93M51.500 52V66", 1.8),
    cut(disc(26, 70, 9.5) + disc(75, 70, 9.5)), fill(disc(26, 70, 7.5) + disc(75, 70, 7.5)), cut(disc(26, 70, 3) + disc(75, 70, 3)), line("M0 80H100", 2.2),
  ],
  sugarloaf: [
    fill("M40 78Q42 30 58 14Q64 8 70 14Q84 32 90 78Z"), fill("M0 78Q6 54 20 50Q36 52 44 78Z"),
    scratch("M62 20Q54 40 56 66M72 26Q78 46 78 66M22 56Q18 64 20 74", 2), line("M20 50L62 13", 1.6),
    fill("M34 41h9v7h-9z"), line("M38.500 34V41", 1.6), line("M6 24q5-6 9 0q4-6 9 0", 2), sea(84), line(waves(14, 91, 6), 2),
  ],
  waterfall: [
    pine(10, 24, 18), pine(24, 22, 16), pine(88, 24, 20), pine(74, 22, 14), fill("M0 22H100V70L90 78H76V30H24V78H10L0 70Z"),
    line("M29 34V66M35 30V74M41 32V62M47 30V72M53 32V66M59 30V74M65 32V60M71 34V70", 2.2),
    line("M22 78q4-7 9-3q3-7 9-2q4-7 10-1q5-6 10 0q6-5 9 2q6-4 9 4"), sea(),
  ],
  torres: [
    fill("M6 78L26 52L32 20L40 14L44 46L48 10L57 6L61 44L66 20L73 25L78 54L94 78Z"),
    scratch("M35 26L33 50M52 16L51 46M69 32L70 52M20 70Q34 58 48 68T80 66"), sea(),
  ],
  machu: [
    fill("M44 52Q52 40 56 22Q60 6 66 8Q72 14 76 34Q80 50 92 60L98 78H36Z"), scratch("M58 26Q62 34 60 46M68 18Q70 32 76 46"),
    line("M2 56H40M6 64H38M2 72H36"), fill("M8 56V46h8v10zM20 56V42h10v14z"), cut(box(23, 47, 4, 5)), line("M0 80H100"),
  ],
  beach: [
    ...palm(34, 20, 74, -16), fill("M0 78Q22 64 58 74L64 78Z"), fill("M52 56Q56 40 70 40Q84 40 88 56Q83 52 79 56Q75 52 70 56Q65 52 61 56Q57 52 52 56Z"),
    line("M70 40V76", 2.2), line("M78 76L92 66M80 76H96", 2.4), line(disc(84, 18, 7), 2.2), line(waves(2, 85, 8), 2.2), line(waves(14, 92, 6), 2),
  ],
  iceberg: [
    fill("M6 60L18 34L28 40L42 10L56 26L62 20L74 46L80 44L86 60Z"),
    scratch("M42 10L36 34L44 44L38 60M56 26L52 42L60 52L58 60M18 34L20 48L16 60M74 46L70 60", 2),
    line("M12 66L22 78L46 88L66 78L76 66", 2.2), line(waves(0, 64, 3), 2), fill("M88 78Q88 66 78 60Q86 58 91 64Q96 58 104 60Q94 66 94 78Z"), line("M80 82q5-4 10 0t10 0", 2),
  ],

  // Africa and the Middle East
  kasbah: [
    fill("M34 78L37 28H63L66 78Z"), fill("M35 26v-7h4v4h5v-4h4v4h4v-4h4v4h5v-4h4v7z"), fill("M12 78L14 50H36V78ZM64 78V50H86L88 78Z"), fill("M13 48v-5h4v3h4v-3h4v3h4v-3h4v5zM67 48v-5h4v3h4v-3h4v3h4v-3h4v5z"),
    cut(arch(45, 78, 10, 18) + arch(42, 46, 5, 10) + arch(53, 46, 5, 10) + box(20, 58, 4, 6) + box(76, 58, 4, 6)), scratch("M40 52l4 3 4-3 4 3 4-3 4 3", 1.8),
    ...palm(6, 44), ...palm(94, 40), ground(0, 100),
  ],
  pyramids: [
    fill("M2 78L36 22L70 78Z"), fill("M62 78L56 68L74 42L98 78Z"), scratch("M36 22L46 78M74 42L80 78", 2.2),
    scratch("M14 62H42M21 50H40M28 38H38M8 72H45", 1.3), line(disc(78, 20, 8), 2.2), line("M0 84Q24 78 50 84T100 84", 2.2),
  ],
  door: [
    line("M18 78V38A32 32 0 0 1 82 38V78", 2.4), fill("M26 78V38A24 24 0 0 1 74 38V78Z"), scratch("M50 14V78M26 40H74", 1.8),
    cut(each([32, 38, 44, 56, 62, 68], (x) => disc(x, 46, 1.7) + disc(x, 74, 1.7)) + each([53, 60, 67], (y) => disc(32, y, 1.7) + disc(44, y, 1.7) + disc(56, y, 1.7) + disc(68, y, 1.7)) + disc(38, 60, 3.6) + disc(62, 60, 3.6) + disc(38, 32, 3) + disc(62, 32, 3)),
    line("M10 82H90M4 88H96", 2.6), line("M6 80V62M6 66q-6-2-5-8M6 66q6-2 5-8M94 80V62M94 66q-6-2-5-8M94 66q6-2 5-8", 2.2),
  ],
  tablemountain: [
    fill("M0 66L12 54L20 34Q23 27 29 28L76 27Q82 27 85 34L92 52L100 60V74H0Z"), scratch("M30 32L27 48L33 60M44 32V50L40 64M58 32L60 46L56 62M72 32L70 48L78 62", 2),
    line("M16 20Q24 12 34 17Q42 8 54 14Q66 8 74 16Q84 13 90 21", 2.4), sea(80), line(waves(14, 88, 6), 2),
  ],
  giraffe: [
    ...acacia(24, 78, 44, 46), fill("M52 46Q56 42 64 44L74 48L78 20L84 12L95 17Q97 20 93 22L86 22L83 54Q82 62 76 62H56Q50 58 52 46Z"),
    line("M55 58V78M61 58V78M74 58V78M80 56V78", 3), line("M84 13L82 7M88 14L88 8M52 48Q47 54 48 62", 1.8),
    cut(disc(60, 51, 2.4) + disc(68, 54, 2.6) + disc(76, 52, 2) + disc(79, 42, 1.9) + disc(81, 33, 1.7) + disc(82, 25, 1.4) + disc(57, 57, 1.6)), ground(),
  ],
  kilimanjaro: [
    fill("M0 54L28 22Q34 14 40 16L50 13L60 16Q68 14 74 24L100 54Z"),
    cut("M31 21Q35 16 40 18L50 15L60 18Q66 16 71 23L66 30L61 24L56 33L50 25L45 34L40 25L36 30Z"),
    ...acacia(70, 80, 21, 40), ...acacia(24, 80, 16, 28), line("M2 80H98M42 73h8M46 77h10", 2.2),
  ],
  petra: [
    line("M8 78V20Q14 6 30 4H70Q86 6 92 20V78", 2.6), fill("M22 48L50 40L78 48V52H22Z"),
    fill(each([24, 34, 44, 53, 63, 73], (x) => box(x, 53, 4, 22))), fill("M20 75H80V78H20Z"), fill("M28 24L36 19V24ZM72 24L64 19V24ZM28 25H36V38H28ZM64 25H72V38H64ZM42 20L50 11L58 20Z"),
    fill("M42 22H58V25H42ZM43 26H46V37H43ZM48.500 26H51.500V37H48.500ZM54 26H57V37H54ZM41 37H59V39H41Z"), fill(arch(48.6, 75, 3.4, 16)), line("M14 30V50M86 30V50", 2), ground(0, 100),
  ],
  plateau: [
    line(disc(78, 20, 8), 2.2), fill("M4 72L18 58L24 34H66L74 56L96 72Z"), scratch("M32 38L29 56L34 68M44 38V54L40 68M56 38L60 54L56 68", 2),
    fill("M28 32V26H36V32ZM40 32V22H46V32ZM50 32V27H60V32Z"), line("M14 66L22 60L17 55L24 50L20 45", 1.8), line("M2 78H98", 2), line(waves(2, 85, 8), 2), line(waves(14, 92, 6), 2),
  ],
  towers: [
    fill("M47 78V44H44V56H41V78ZM47 44V30H49L50 -2L51 30H53V44H56V56H59V78H47Z"), scratch("M50 36V74", 1.4),
    fill("M22 78V48L32 40V78ZM68 78V36Q80 48 78 78ZM10 78V60H20V78ZM82 78V58H92V78Z"), scratch("M27 50V74M72 50V74M15 64V74M87 62V74", 2),
    line("M0 84Q20 76 40 84T80 83L100 80", 2.4), line("M14 90Q40 84 64 90", 2),
  ],
  balloons: [
    ...balloon(34, 24, 18), ...balloon(74, 34, 13), ...balloon(58, 10, 7), fill("M4 80Q8 62 14 54Q20 62 24 80ZM40 80Q46 64 51 60Q57 66 62 80ZM74 80Q80 68 85 64Q91 70 96 80Z"),
    cut(arch(12, 72, 4, 7) + arch(49, 74, 4, 6) + arch(83, 76, 4, 6)), line("M0 80H100", 2.2),
  ],

  // Asia
  longtail: [
    line("M56 50L62 20Q66 8 74 10Q82 8 86 22L92 48", 2.4), line("M68 18Q66 30 70 40M78 18Q82 28 80 38", 1.6), ...palm(14, 26, 56, 2),
    fill("M4 56Q26 64 60 62L82 58L96 36Q97 58 86 72Q56 80 26 74Q10 68 4 56Z"), scratch("M14 64Q48 72 88 62", 1.8),
    fill("M28 42Q46 36 64 42V46H28Z"), line("M32 46V60M46 45V62M60 46V60", 2), line("M92 42l6 6M91 46l5 8", 2), line(waves(2, 82, 8), 2.2), line(waves(14, 90, 6), 2),
  ],
  junk: [
    fill("M2 70Q2 34 12 26Q22 22 26 40Q30 50 32 70Z"), fill("M76 70Q76 48 84 40Q94 38 98 70Z"), scratch("M12 32Q8 48 12 62M88 46Q86 56 88 66", 1.8),
    cut("M32 72V6H74V72Z"), fill("M50 58V8Q34 26 34 58ZM53 58V16Q70 30 70 58Z"), scratch("M36 46H50M39 34H50M43 22H50M53 28H66M53 38H69M53 48H70", 1.8),
    fill("M28 62H76L82 58L76 74H34Z"), line("M51.500 62V4", 2), line(waves(2, 82, 8), 2.2), line(waves(14, 90, 6), 2),
  ],
  terraces: [
    fill("M28 46L46 14L50 17L55 13L76 46Z"), scratch("M48 20L44 32L50 44M56 20L62 40", 2), line("M50 10Q44 4 51 0M58 8Q64 4 58 -1", 2),
    line("M4 52Q30 42 52 50T98 50", 2.6), line("M0 60Q28 48 52 58T100 58", 2.6), line("M0 68Q30 56 54 66T100 66", 2.6), line("M0 76Q30 64 56 74T100 74", 2.6), line("M4 84Q30 73 58 82T98 82", 2.6),
    line("M20 60v-4M34 58v-4M66 64v-4M80 62v-4M14 70v-4M42 66v-4M72 72v-4M88 70v-4M28 74v-4M60 80v-4", 1.8), ...palm(90, 26, 50, 1),
  ],
  twintowers: [
    fill("M20 78V42H23V28H26V18H29V10L31 -2L33 10V18H36V28H39V42H42V78ZM58 78V42H61V28H64V18H67V10L69 -2L71 10V18H74V28H77V42H80V78Z"),
    scratch("M27 34V74M31 24V74M35 34V74M65 34V74M69 24V74M73 34V74", 1.5), fill("M41 46H59V50H41Z"), line("M44 60L50 50L56 60", 2),
    fill("M6 78V62H16V78ZM84 78V58H94V78Z"), scratch("M11 65V75M89 62V74", 2), ground(0, 100),
  ],
  supertrees: [...supertree(28, 24, 40), ...supertree(68, 8, 48), ...supertree(94, 42, 22), ...supertree(7, 46, 20), line("M20 52Q44 60 66 44", 2.2), ground(0, 100), sea(86)],
  fuji: [
    line("M50 6a22 22 0 0 1 22 22M28 28a22 22 0 0 1 22-22", 2), fill("M0 74L34 34Q40 24 45 25L50 23L55 25Q60 24 66 34L100 74Z"),
    cut("M35 36Q41 27 45 28L50 26L55 28Q59 27 65 36L69 41L62 46L58 40L53 50L48 42L43 50L39 41L31 46Z"),
    ...blossom(12, 34, 5), ...blossom(86, 24, 6), ...blossom(24, 14, 3.6), ...blossom(76, 48, 3.4), line("M4 80H96M18 86H82", 2.2),
  ],
  greatwall: [
    line("M0 44L18 24L34 38L58 12L80 34L100 22", 2), fill("M0 78V66L22 54L22 62L46 66L58 48L74 42L74 50L64 54L54 76L46 78Z"),
    fill("M20 60V38H42V64ZM18 38V31H22V34H27V31H31V34H35V31H40V34H44V38Z"), fill("M70 50V32H86V52ZM68 32V26H71V29H75V26H79V29H83V26H88V32Z"),
    cut(arch(24, 52, 5, 9) + arch(33, 52, 5, 9) + arch(75, 44, 5, 8)), scratch("M4 70L20 61M46 70L58 52L70 47", 1.6), fill("M86 44L100 52V60L86 52Z"),
    line("M60 78Q76 62 100 72M72 80Q84 72 100 80", 2),
  ],
  tajmahal: [
    fill("M36 34Q30 24 40 16Q48 10 50 3Q52 10 60 16Q70 24 64 34Z"), fill("M26 38H74V68H26Z"), cut(arch(43, 68, 14, 24) + arch(30, 52, 7, 11) + arch(63, 52, 7, 11) + arch(30, 67, 7, 11) + arch(63, 67, 7, 11)),
    fill("M28 36Q26 30 31 26Q36 30 34 36ZM66 36Q64 30 69 26Q74 30 72 36Z"),
    fill("M9 68L10 26H15L16 68ZM84 68L85 26H90L91 68ZM8 26Q8 20 12.500 16Q17 20 17 26ZM83 26Q83 20 87.500 16Q92 20 92 26Z"), scratch("M9 40H16M9 54H16M84 40H91M84 54H91", 1.4),
    fill("M4 70H96V74H4Z"), line("M10 80H90M24 86H76", 2.2),
  ],
  viaduct: [
    fill("M4 34H18V28H26V34H30V22H42V34ZM46 25H64V34H46ZM68 25H86V34H68Z"), cut(box(33, 25, 6, 5) + box(49, 27, 5, 4) + box(56, 27, 5, 4) + box(71, 27, 5, 4) + box(78, 27, 5, 4)),
    line("M22 24q-2-8 6-10t8-8", 2.4), fill("M0 38H100V80H92V78H84V80H74V80H62V80H50V80H38V80H26V80H14V80H0Z"),
    cut(each([5, 24, 43, 62, 81], (x) => arch(x, 81, 14, 34))), line("M0 37H100", 2.4), ...palm(12, 62, 82), ...palm(88, 60, 82), line("M0 84H100", 2),
  ],
  bungalow: [
    fill("M32 36Q48 24 50 12Q52 24 68 36L74 42H26ZM33 44H67V58H33Z"), cut(box(38, 47, 7, 11) + box(48, 47, 13, 7)), scratch("M50 18L42 38M50 18V38M50 18L58 38", 1.4),
    fill("M22 58H100V62H22Z"), line("M28 62V78M40 62V76M52 62V78M64 62V76M76 62V78M88 62V76", 2.4), line("M76 58V50M86 58V50M96 58V50M72 50H100", 1.8), ...palm(12, 28, 74, 2), fill("M0 76Q12 68 26 76Z"),
    line(waves(2, 83, 8), 2.2), line(waves(14, 91, 6), 2),
  ],
  himalaya: [
    fill("M0 78L22 40L32 50L52 16L66 36L74 28L100 78Z"), scratch("M52 16L46 34L54 42L48 54M22 40L20 54L26 62M74 28L70 44L78 54", 2.2),    line("M2 10Q50 40 98 4", 1.6), fill("M12 15h9v9h-9zM27 21h9v9h-9zM65 20h9v-9h-9zM80 13h9v-9h-9z"), line("M0 84H100", 2),
  ],
  palacegate: [
    fill("M22 20Q50 14 78 20L90 14L82 28H18L10 14Z"), fill("M30 8H70L76 16H24Z"), fill("M26 30H74V38H26Z"), scratch("M36 31V37M46 31V37M56 31V37M66 31V37", 2),
    fill("M14 42Q50 36 86 42L98 36L90 50H10L2 36Z"), fill("M18 52H82V78H18Z"), cut(arch(42, 78, 16, 20) + arch(25, 78, 10, 14) + arch(65, 78, 10, 14)), scratch("M18 56H82", 1.4), ground(4, 96),
  ],
  outrigger: [
    line(disc(80, 20, 8), 2.2), fill("M46 54L24 6Q62 18 70 54Z"), scratch("M30 12L50 52M40 14L58 52", 1.8), line("M46 56V20", 2),
    fill("M8 54Q12 66 24 68H74Q86 66 92 52Q80 60 50 60T8 54Z"), line("M16 78H84M32 66L24 78M68 66L76 78", 2.4), line(waves(2, 85, 8), 2), line(waves(14, 92, 6), 2),
  ],

  // Oceania and the ends of the earth
  opera: [
    line("M46 58Q70 22 100 44M54 48V56M64 40V56M74 36V56M84 36V56M94 40V56M46 56H100", 1.8),
    cut("M4 70L10 34L30 22L48 28L66 34L86 60L88 70Z"), fill("M8 66Q8 40 30 26Q38 44 34 66Z"), fill("M30 66Q36 40 56 32Q60 50 54 66Z"), fill("M52 66Q58 48 74 42Q76 54 72 66Z"),
    scratch("M14 64Q16 46 28 32M38 64Q42 48 53 38M58 64Q62 54 71 47", 1.8), fill("M4 68H86V74H4Z"), sea(82), line(waves(14, 90, 6), 2),
  ],
  kiwi: [
    fill("M28 44Q36 24 58 26Q82 30 82 52Q78 68 60 68Q44 68 38 58Q32 60 25 56Q17 50 20 42Q23 36 28 38Z"), line("M22 52Q12 60 5 74", 2.6), cut(disc(27, 46, 1.9)),
    line("M52 66L48 80M48 80L40 82M48 80L50 84M66 66L66 80M66 80L58 82M66 80L69 84", 2.8), scratch("M50 36q6-2 10 1M58 44q7-2 12 2M46 48q6-2 10 1M62 56q6-2 10 1M50 58q5-1 8 1", 1.7),
    line("M92 82Q84 50 94 22M91 72l-8-5M90 62l-8-5M90 52l-7-5M91 42l-6-5M92 72l7-6M91 62l8-6M91 52l8-6M92 42l7-6", 2),
  ],
  penguin: [
    fill("M50 8C62 8 66 18 65 28C74 38 76 52 72 66Q68 78 50 78T28 66C24 52 26 38 35 28C34 18 38 8 50 8Z"), cut("M50 32C60 32 65 44 64 56Q62 72 50 72T36 56C35 44 40 32 50 32Z"),
    cut(disc(44, 21, 2.2) + disc(56, 21, 2.2)), cut("M46 26H54L50 32Z"), fill("M26 42Q16 52 18 62Q26 58 30 50ZM74 42Q84 52 82 62Q74 58 70 50Z"),
    fill("M36 78Q42 74 48 80H34ZM64 78Q58 74 52 80H66Z"), line("M0 82H100", 2.2), line("M0 70L10 56L16 64M84 66L92 52L100 66", 2.2),
  ],
  atoll: [
    ...palm(40, 24, 66, 8), ...palm(62, 34, 66, -4), fill("M18 70Q48 56 84 70Q52 78 18 70Z"), line("M6 72a44 12 0 0 0 88 0", 2.2), line(disc(84, 20, 7), 2.2), line(waves(14, 91, 6), 2),
  ],
};
