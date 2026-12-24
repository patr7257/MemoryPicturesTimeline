// Sizes and breaks the words on a stamp. An svg cannot wrap or shrink text, and
// the server cannot measure it, so the widths of the letters are kept here.
import type { StampDate } from "@/lib/passport/types";

export type Face = "sans" | "serif" | "hand" | "type";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,-'·&()";
// Hundredths of the font size: Nunito 900, Georgia 700 (its fallbacks are not
// wider) and Caveat 700, measured in Chromium.
const WIDTHS: Record<Exclude<Face, "type">, number[]> = {
  sans: [76,70,69,79,61,58,75,79,31,39,71,59,88,76,81,68,81,71,65,64,75,74,113,70,65,63,57,62,48,62,56,40,63,61,28,29,58,35,90,61,60,62,62,43,50,43,60,54,87,57,54,49,60,60,60,60,60,60,60,60,60,60,29,27,27,45,27,27,77,41,41],
  serif: [76,76,72,83,72,67,81,91,45,60,82,69,102,84,82,70,82,80,65,68,83,76,113,81,73,69,60,65,53,66,57,39,58,68,35,35,63,34,102,69,64,66,65,52,51,40,68,57,86,59,56,53,70,49,63,62,65,60,65,55,68,65,25,33,33,38,27,34,80,45,45],
  hand: [51,52,48,59,53,47,49,57,41,32,51,43,73,62,51,47,49,54,50,46,48,49,72,52,50,52,45,44,36,40,33,30,36,47,20,21,37,18,57,46,36,38,38,36,35,33,37,33,52,34,34,32,45,45,45,45,45,43,47,45,45,44,24,20,20,33,12,19,56,33,33],
};
// Letters that do not come apart into a plain letter and an accent.
const WIDE: Record<string, number> = { "Æ": 107, "æ": 100, "Ø": 82, "ø": 64, "Ł": 69, "ł": 38, "Ə": 80, "ə": 58, "ß": 66, "ı": 34 };

/** Width of a text at font size 1, letter spacing (in em) included. */
export function textWidth(text: string, face: Face, spacing = 0): number {
  let sum = 0;
  let count = 0;
  for (const char of text.normalize("NFD")) {
    if (/\p{M}/u.test(char)) continue;
    count++;
    if (face === "type") sum += 60;
    // An unknown letter counts as a wide one: too small beats cut off.
    else sum += WIDE[char] ?? WIDTHS[face][CHARS.indexOf(char)] ?? 95;
  }
  return sum / 100 + count * spacing;
}

// Every way to break the words over at most `max` lines.
function breaks(words: string[], max: number): string[][] {
  if (max === 1 || words.length === 1) return [[words.join(" ")]];
  const all = [[words.join(" ")]];
  for (let i = 1; i < words.length; i++) {
    for (const rest of breaks(words.slice(i), max - 1)) all.push([words.slice(0, i).join(" "), ...rest]);
  }
  return all;
}

export type Fitted = { lines: string[]; size: number };
export const LINE_HEIGHT = 1.04;

/** The largest setting of a text in a box, broken over lines where that helps. */
export function fitText(
  text: string,
  face: Face,
  box: { width: number; height?: number; size: number; lines?: number; spacing?: number },
): Fitted {
  let best: Fitted = { lines: [text], size: 0 };
  for (const lines of breaks(text.trim().split(/\s+/), box.lines ?? 1)) {
    const widest = Math.max(...lines.map((line) => textWidth(line, face, box.spacing)));
    const room = lines.length > 1 ? (box.height ?? box.size) / (lines.length * LINE_HEIGHT) : box.size;
    const size = Math.min(box.size, room, box.width / Math.max(widest, 0.01));
    // Fewer lines win unless more lines make the letters clearly larger.
    if (size > best.size * 1.08) best = { lines, size };
  }
  return best;
}

/** A place that would print too small loses what follows the comma, then its end. */
export function fitPlace(place: string, face: Face, box: Parameters<typeof fitText>[2], smallest: number): Fitted {
  const full = fitText(place, face, box);
  if (full.size >= smallest) return full;
  const town = place.split(/[,(/]/)[0].trim() || place;
  const short = fitText(town, face, box);
  if (short.size >= smallest) return short;
  let cut = [...town];
  while (cut.length > 3 && fitText(cut.join("") + "...", face, box).size < smallest) cut = cut.slice(0, -1);
  return fitText(cut.join("").trimEnd() + "...", face, box);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type DateStyle = "short" | "dots" | "iso" | "month-first";

/** The date as the stamp prints it. */
export function printedDate(date: StampDate, style: DateStyle): string {
  if (date.kind === "none") return "UNDATED";
  if (date.kind === "year") return String(date.year);
  const [year, month, day] = date.date.split("-");
  const short = (MONTHS[Number(month) - 1] ?? "").slice(0, 3).toUpperCase();
  if (style === "dots") return `${day}.${month}.${year}`;
  if (style === "iso") return date.date;
  if (style === "month-first") return `${short} ${day} ${year}`;
  return `${day} ${short} ${year}`;
}

/** The date as a person says it, null when there is none. */
export function spokenDate(date: StampDate): string | null {
  if (date.kind === "none") return null;
  if (date.kind === "year") return String(date.year);
  const [year, month, day] = date.date.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

export function ordinal(n: number): string {
  const tail = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${tail}`;
}

/** Same letters apart from accents and case: Perú and Peru. */
export const sameName = (a: string, b: string) => {
  const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return plain(a) === plain(b);
};
