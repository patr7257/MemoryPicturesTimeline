// The line drawings of the booklet. Fixed geometry, worked out once.
import styles from "./passport.module.css";

const f = (n: number) => n.toFixed(1);

// Two laurel branches, mirrored.
const laurel = (() => {
  let d = "";
  for (const side of [-1, 1]) {
    const p = (x: number, y: number) => `${f(100 + side * x)} ${f(y)}`;
    d += `M${p(8, 184)}Q${p(86, 172)} ${p(82, 74)}`;
    for (let i = 0; i < 8; i++) {
      const t = 0.16 + i * 0.115;
      const x = 2 * (1 - t) * t * 86 + t * t * 82 + (1 - t) * (1 - t) * 8;
      const y = (1 - t) * (1 - t) * 184 + 2 * (1 - t) * t * 172 + t * t * 74;
      const a = Math.atan2(172 - y, 86 - x) * (1 - t) - 1.45 * t;
      for (const k of [-0.75, 0.75]) {
        const ex = x + 19 * Math.cos(a + k);
        const ey = y + 19 * Math.sin(a + k);
        const n = k > 0 ? 5 : -5;
        const mx = (x + ex) / 2;
        const my = (y + ey) / 2;
        const sx = n * Math.sin(a + k);
        const sy = n * Math.cos(a + k);
        d += `M${p(x, y)}Q${p(mx - sx, my + sy)} ${p(ex, ey)}Q${p(mx + sx, my - sy)} ${p(x, y)}`;
      }
    }
  }
  return d;
})();

// A globe with a photo resting on it, between laurels.
export function CoverEmblem({ className, inside, weight = 1.5 }: { className?: string; inside: string; weight?: number }) {
  return (
    <svg className={`${styles.lines} ${className ?? ""}`} viewBox="0 0 200 200" strokeWidth={weight} aria-hidden>
      <circle cx="100" cy="92" r="52" />
      <ellipse cx="100" cy="92" rx="20" ry="52" />
      <ellipse cx="100" cy="92" rx="39" ry="52" />
      <path d="M48 92H152M55 66H145M55 118H145M100 40V144" />
      <g transform="rotate(-9 100 92)">
        <rect x="70" y="58" width="60" height="68" rx="2" fill={inside} strokeWidth={weight * 1.4} />
        <rect x="76" y="64" width="48" height="44" />
        <path d="M76 102l14-17 10 10 8-8 16 17" />
        <circle cx="112" cy="76" r="4.5" />
      </g>
      <path d={laurel} />
    </svg>
  );
}

const hatch = Array.from({ length: 56 }, (_, i) => `M0 ${i * 3 + 1}q16 ${i % 2 ? 3 : -3} 32 0t32 0t32 0t32 0`).join("");
const BUST =
  "M63 28c17 0 27 13 27 31 0 15-6 27-14 33v13c4 9 38 11 46 36 2 7 3 14 3 23H1c0-9 1-16 3-23 8-25 42-27 46-36V92c-8-6-14-18-14-33 0-18 10-31 27-31Z";

// The engraved portrait, in the person's own colour.
export function Portrait({ color, clipId, className }: { color: string; clipId: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 126 164" aria-hidden>
      <defs>
        <clipPath id={clipId}>
          <path d={BUST} />
        </clipPath>
      </defs>
      <path fill="#ecd9b8" d="M0 0h126v164H0z" />
      <path d={hatch} stroke="#c69a63" strokeWidth=".6" fill="none" />
      <g clipPath={`url(#${clipId})`}>
        <path fill={color} d="M0 0h126v164H0z" />
        <path d={hatch} stroke="#f3dcb8" strokeWidth="1" fill="none" />
      </g>
    </svg>
  );
}

// Laser holes, 5 by 7 dots per character, one number per row.
const DOTS: Record<string, number[]> = {
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [14, 17, 1, 6, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 4, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  T: [31, 4, 4, 4, 4, 4, 4],
  V: [17, 17, 17, 17, 10, 10, 4],
};

export function PerforatedNumber({ text }: { text: string }) {
  let x = 1;
  let d = "";
  for (const char of text.toUpperCase()) {
    const rows = DOTS[char];
    rows?.forEach((bits, row) => {
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) d += `M${f(x + col * 2.3)} ${f(row * 2.3 + 1)}h0`;
      }
    });
    x += rows ? 14.5 : 8;
  }
  return (
    <svg className={styles.perf} viewBox={`0 0 ${f(x)} 16`} width={x} height={16} aria-hidden>
      <path d={d} fill="none" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
