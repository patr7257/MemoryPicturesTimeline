// placeholder, replaced at merge
import type { Stamp, StampDesign } from "@/lib/passport/types";

const INKS = ["#a3322b", "#2c4a86", "#2f6547", "#5a3a7c", "#8a4a12", "#1f6a86", "#37332f", "#9a3040"];
const FRAMES = [
  "M84 4a80 80 0 1 0 .1 0zM84 12a72 72 0 1 0 .1 0z",
  "M12 34H156a8 8 0 0 1 8 8V126a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z",
  "M50 4H118L164 50V118L118 164H50L4 118V50zM53 11H115L157 53V115L115 157H53L11 115V53z",
  "M84 4 160 46V122L84 164 8 122V46z",
];

function dateText(stamp: Stamp): string {
  if (stamp.date.kind === "none") return "";
  if (stamp.date.kind === "year") return String(stamp.date.year);
  return stamp.date.date.split("-").reverse().join(" ");
}

export function StampArt({
  stamp,
  design,
  size = 168,
  className,
}: {
  stamp: Stamp;
  design: StampDesign;
  size?: number;
  className?: string;
}) {
  const name = stamp.countryName.toLocaleUpperCase("en-US");
  const fit = (text: string, at: number) => Math.min(at, 210 / Math.max(6, text.length));
  return (
    <svg
      viewBox="0 0 168 168"
      width={size}
      height={size}
      className={className}
      style={{ color: INKS[design.ink % INKS.length] }}
      fontWeight="800"
      textAnchor="middle"
      aria-hidden
    >
      <path d={FRAMES[design.frame % FRAMES.length]} fill="none" stroke="currentColor" strokeWidth="3" />
      {design.shape && <path d={design.shape} transform="translate(57 38) scale(.54)" fill="currentColor" />}
      <g fill="currentColor">
        <text x="84" y="107" fontSize={fit(name, 17)}>{name}</text>
        <text x="84" y="121" fontSize="11.5">{dateText(stamp)}</text>
        {stamp.place && <text x="84" y="132" fontSize={fit(stamp.place, 11)}>{stamp.place}</text>}
      </g>
    </svg>
  );
}
