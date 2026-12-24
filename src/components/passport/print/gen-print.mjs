// Draws what is "printed" on the passport: security paper, leather grain and the
// lost and found seal. Everything is seeded, so a new run gives the same files.
// Run from the repo root: node src/components/passport/print/gen-print.mjs
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const W = 342;
const H = 541;
const SCALE = 2;
const f = (n) => n.toFixed(1);

function rosette(cx, cy, r, n, a, loops, m = 0) {
  let d = "";
  for (let k = 0; k < loops; k++) {
    const phase = (k / loops) * Math.PI * 2;
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * Math.PI * 2;
      const q = r * (1 - a + a * Math.sin(n * t + phase) + m * Math.sin(3 * n * t - phase));
      d += (i ? "L" : "M") + f(cx + q * Math.cos(t)) + " " + f(cy + q * Math.sin(t));
    }
  }
  return d;
}

function waves(y0, y1, lines, amp, freq, twist) {
  let d = "";
  for (let k = 0; k < lines; k++) {
    const y = y0 + ((y1 - y0) * k) / (lines - 1);
    for (let x = -4; x <= W + 4; x += 6) {
      const v = y + amp * Math.sin(x * freq + k * twist) * Math.cos(x * 0.009 + k * 0.05);
      d += (x === -4 ? "M" : "L") + x + " " + f(v);
    }
  }
  return d;
}

function page(paper, colors, opacity, art) {
  const stops = colors
    .map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * SCALE}" height="${H * SCALE}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}">${stops}</linearGradient></defs><rect width="${W}" height="${H}" fill="${paper}"/><g fill="none" stroke="url(#g)" stroke-width=".55" opacity="${opacity}">${art.map((d) => `<path d="${d}"/>`).join("")}</g></svg>`;
}

const rust = "#b4562f";
const ochre = "#b98a2e";
const sage = "#6d8a5c";
const blue = "#5b7f98";
const rose = "#b3606a";
const cream = "#f7eedc";

const pages = {
  "paper-1": page(cream, [rust, ochre, sage], 0.42, [
    waves(-10, H + 10, 62, 9, 0.028, 0.32),
    rosette(171, 270, 150, 12, 0.28, 9),
  ]),
  "paper-2": page(cream, [blue, sage, ochre], 0.42, [
    waves(-10, H + 10, 62, 12, 0.02, -0.27),
    rosette(171, 210, 130, 9, 0.34, 9),
    rosette(171, 210, 52, 14, 0.3, 6),
  ]),
  "paper-3": page(cream, [rose, rust, ochre], 0.4, [
    waves(-10, H + 10, 58, 7, 0.04, 0.22),
    rosette(171, 330, 150, 7, 0.4, 10),
  ]),
  "paper-4": page(cream, [sage, blue, rose], 0.42, [
    waves(-10, H + 10, 62, 14, 0.017, 0.4),
    rosette(100, 180, 88, 10, 0.32, 8),
    rosette(250, 380, 88, 10, 0.32, 8),
  ]),
  endpaper: page("#efd3ae", [rust, ochre, rust], 0.62, [
    waves(-10, H + 10, 84, 10, 0.03, 0.5),
    rosette(171, 270, 165, 16, 0.3, 12, 0.05),
  ]),
};

for (const [name, svg] of Object.entries(pages)) {
  await sharp(Buffer.from(svg)).webp({ quality: 62, effort: 6 }).toFile(path.join(here, `${name}.webp`));
}

// Leather grain: distance to cell borders, lit from the top left.
{
  const n = 220;
  let s = 7;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const g = 26;
  const cell = n / g;
  const points = [];
  for (let i = 0; i < g * g; i++) points.push([((i % g) + r()) * cell, (Math.floor(i / g) + r()) * cell]);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let a = 1e9;
      let b = 1e9;
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const cx = (Math.floor(x / cell) + i + g) % g;
          const cy = (Math.floor(y / cell) + j + g) % g;
          const p = points[cy * g + cx];
          let dx = Math.abs(p[0] - x);
          let dy = Math.abs(p[1] - y);
          dx = Math.min(dx, n - dx);
          dy = Math.min(dy, n - dy);
          const d = Math.hypot(dx, dy);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      h[y * n + x] = Math.min(1, (b - a) / 3.2);
    }
  const px = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = h[y * n + x];
      const lit =
        (v - h[((y + n - 1) % n) * n + ((x + n - 1) % n)]) * 0.9 + (v - 1) * 0.35 + (r() - 0.5) * 0.08;
      const o = (y * n + x) * 4;
      px[o] = px[o + 1] = px[o + 2] = lit > 0 ? 255 : 0;
      px[o + 3] = Math.min(255, Math.abs(lit) * 150);
    }
  await sharp(px, { raw: { width: n, height: n, channels: 4 } })
    .webp({ quality: 70, alphaQuality: 70, effort: 6 })
    .toFile(path.join(here, "leather.webp"));
}

const seal = rosette(60, 60, 57, 18, 0.13, 6) + rosette(60, 60, 42, 12, 0.2, 5);
await writeFile(
  path.join(here, "seal.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b8f9b"/><stop offset=".35" stop-color="#7a5bb0"/><stop offset=".65" stop-color="#c0567c"/><stop offset="1" stop-color="#c08a2e"/></linearGradient></defs><path d="${seal}" fill="none" stroke="url(#h)"/></svg>\n`,
);
