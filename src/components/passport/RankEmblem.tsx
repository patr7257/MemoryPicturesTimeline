// Relative: vitest runs without the @/ alias.
import { cn } from "../../lib/utils";
import styles from "./passport.module.css";

// One drawing per rank on a 48 grid: from a daydream to a legend.
const DRAWINGS: string[] = [
  // Daydreamer: a cloud with a star above it
  "M14 35h19a7 7 0 0 0 1.4-13.9A10.5 10.5 0 0 0 14.3 20 7.6 7.6 0 0 0 14 35zM37 8l1.3 3.2 3.2 1.3-3.2 1.3L37 17l-1.3-3.2-3.2-1.3 3.2-1.3z",
  // Day Tripper: the sun over a hill
  "M4 37c8-9 15-9 21-4 5-6 12-6 19 1M15.5 27.5a9 9 0 1 1 17 .3M24 8.5V5M11.5 13.5 9 11M36.5 13.5 39 11M8 24H4.5M43.5 24H40",
  // Weekender: a tent under a flag
  "M24 13 7 38h34zM24 13V6l7 2.5-7 2.5M24 24l-7 14M24 24l7 14",
  // Backpacker: a backpack with a rolled mat
  "M14 17a10 10 0 0 1 20 0v17H14zM19.5 8.5V6h9v2.5M19 22h10M19 27h10v7M19 27v7M14 21h-3.5v10H14M34 21h3.5v10H34M12 34h24v5.5H12z",
  // Wanderer: a path into the mountains
  "M4 31 16 13l7 10 5-6.5L44 31M12.5 18.5l3.5 2 3.3-2.3M8 41c10 0 5-7 14-8 6-.7 5-5 3-6.5M22 41c9-.5 9-7 4-9",
  // Voyager: a sailing boat
  "M23 6v25M23 8c9 5 12 13 12 20H23M19 13c-6 4-8 10-8 15h8zM6 32h36l-5.5 8h-24zM5 44c3.5-2 6-2 9 0s6 2 9 0 6-2 9 0 6 2 9 0",
  // Pathfinder: a signpost
  "M24 5v38M17 43h14M24 9h13l4 4.5-4 4.5H24M24 22H11l-4 4.5 4 4.5h13",
  // Navigator: a compass rose
  "M24 4l5 15 15 5-15 5-5 15-5-15-15-5 15-5zM24 4v40M4 24h40M12 12l6.5 4M36 12l-6.5 4M12 36l6.5-4M36 36l-6.5-4",
  // World Traveller: a globe with a flight around it
  "M24 11a13 13 0 1 0 0 26 13 13 0 0 0 0-26zM11 24h26M24 11c4.5 4 6 8 6 13s-1.5 9-6 13c-4.5-4-6-8-6-13s1.5-9 6-13M8 35c-4 5-3 7.5 1.5 6.5M39 12c4-3.5 6-3 5.3.3M41 5.5 39 12l6.5-.5",
  // Living Legend: a star between laurels
  "M24 14l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9zM13 9C5 17 4 30 15 40M35 9c8 8 9 21-2 31M8.5 16.5l-3.5-2M6.5 24H3M8 31.5 4.5 33M39.5 16.5l3.5-2M41.5 24H45M40 31.5l3.5 1.5M19 42h10",
];

// The wax edge gets finer with the level.
const EDGES = DRAWINGS.map((_, i) => {
  const waves = 10 + i * 2;
  let d = "";
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * Math.PI * 2;
    const r = 46 + 2.6 * Math.cos(a * waves);
    d += `${k ? "L" : "M"}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
});

// Decoration for a screen reader: the name and number of the rank always stand
// beside it as text.
export function RankEmblem({
  level,
  reached = true,
  celebrate = false,
  className,
}: {
  level: number;
  reached?: boolean;
  celebrate?: boolean;
  className?: string;
}) {
  const i = Math.max(1, Math.min(DRAWINGS.length, level)) - 1;
  const gold = i === DRAWINGS.length - 1;
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)} aria-hidden>
      {celebrate && (
        <svg viewBox="0 0 100 100" className={cn(styles.rankRays, "text-primary")}>
          {Array.from({ length: 16 }, (_, k) => (
            <path key={k} d="M50 4v12" stroke="currentColor" strokeWidth="3" transform={`rotate(${k * 22.5} 50 50)`} />
          ))}
        </svg>
      )}
      <svg viewBox="0 0 100 100" className={cn("size-full overflow-visible", celebrate && styles.rankUp)}>
        {reached ? (
          <>
            <path d={EDGES[i]} fill={gold ? "oklch(0.62 0.115 78)" : "var(--primary)"} />
            <circle
              cx="50"
              cy="50"
              r="37"
              fill={gold ? "oklch(0.5 0.1 70)" : "oklch(0.46 0.108 42)"}
              stroke={gold ? "oklch(0.86 0.1 88)" : "oklch(0.65 0.11 48)"}
              strokeWidth="1.6"
            />
            {i >= 6 && <circle cx="50" cy="50" r="33.5" fill="none" stroke="oklch(0.86 0.08 85 / 0.7)" strokeWidth="1" strokeDasharray="1 3" strokeLinecap="round" />}
          </>
        ) : (
          <path d={EDGES[i]} fill="none" stroke="oklch(0.72 0.04 75)" strokeWidth="2" strokeDasharray="5 5" />
        )}
        <path
          d={DRAWINGS[i]}
          // A little up, so the number below never covers it.
          transform="translate(28.4 20) scale(0.9)"
          fill="none"
          stroke={reached ? "oklch(0.965 0.03 88)" : "var(--muted-foreground)"}
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* One plate for every rank, wide enough for "10". */}
        <rect
          x="28"
          y="69"
          width="44"
          height="32"
          rx="16"
          fill={reached ? "oklch(0.975 0.025 88)" : "var(--card)"}
          stroke={!reached ? "oklch(0.72 0.04 75)" : gold ? "oklch(0.5 0.1 70)" : "oklch(0.46 0.108 42)"}
          strokeWidth="3"
        />
        <text
          x="50"
          y="94.4"
          textAnchor="middle"
          fontSize="27"
          fontWeight="800"
          fill={!reached ? "var(--muted-foreground)" : gold ? "oklch(0.4 0.09 65)" : "oklch(0.4 0.1 40)"}
        >
          {i + 1}
        </text>
      </svg>
    </span>
  );
}
