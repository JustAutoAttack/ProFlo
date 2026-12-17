/** The colors found in the app icon, and the CSS built from them. Pure: no DOM. */
export type IconPalette = {
  /** The color found in each wedge around the icon, clockwise from the top. */
  stops: string[];
  /** A ready CSS `background` value: a conic gradient that follows the icon's ring. */
  gradient: string;
  /** Hue (0 to 360) and saturation (0 to 1) of the main accent color. */
  hue: number;
  saturation: number;
  /** Every distinct hue found, the main one first. */
  hues: { hue: number; saturation: number }[];
  /** The exact main color, "#rrggbb". */
  color: string;
  /** The exact colors found, the main one first. */
  colors: string[];
};

const BUCKETS = 36;
const MAX_STOPS = 6;
const MIN_HUE_GAP = 25;
/** The ring is read in this many wedges. */
const WEDGES = 36;
/** Inside a wedge, colors are grouped into this many hues and the biggest group wins. */
const WEDGE_HUES = 12;

type Bucket = {
  count: number;
  r: number;
  g: number;
  b: number;
};

type Rgb = [number, number, number];

export function toHsl(
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;
  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rf) h = ((gf - bf) / d) % 6;
  else if (max === gf) h = (bf - rf) / d + 2;
  else h = (rf - gf) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

export function hslToRgb(
  h: number,
  s: number,
  l: number,
): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function luminance(r: number, g: number, b: number): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast of white text on the color. */
function whiteContrast(r: number, g: number, b: number): number {
  return 1.05 / (luminance(r, g, b) + 0.05);
}

function hex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((value) =>
        Math.max(0, Math.min(255, Math.round(value)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** Wedges with no color take a blend of the nearest colored wedges, going round the ring. */
function fillGaps(found: (Rgb | null)[]): Rgb[] | null {
  const n = found.length;
  if (found.every((color) => color === null)) return null;
  return found.map((color, i) => {
    if (color) return color;
    let before = 1;
    while (!found[(i - before + n) % n]) before++;
    let after = 1;
    while (!found[(i + after) % n]) after++;
    const a = found[(i - before + n) % n] as Rgb;
    const b = found[(i + after) % n] as Rgb;
    const t = before / (before + after);
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ] as Rgb;
  });
}

/**
 * A conic gradient through the wedge colors. Each color sits at the middle of its wedge, and
 * the start and end are the same blend of the last and first colors, so there is no seam.
 */
function conicGradient(colors: Rgb[]): string {
  const step = 360 / colors.length;
  const first = colors[0];
  const last = colors[colors.length - 1];
  const seam = hex(
    (first[0] + last[0]) / 2,
    (first[1] + last[1]) / 2,
    (first[2] + last[2]) / 2,
  );
  const stops = colors.map(
    (color, i) =>
      `${hex(color[0], color[1], color[2])} ${((i + 0.5) * step).toFixed(1)}deg`,
  );
  return `conic-gradient(from 0deg, ${seam} 0deg, ${stops.join(", ")}, ${seam} 360deg)`;
}

/**
 * Finds the icon's colors from square RGBA pixel data (`width` pixels across; read as 512 by
 * 512 in the app). Transparent, grey, near-black and near-white pixels are ignored.
 * The main color comes from grouping colors by hue. The gradient follows the ring: the icon
 * is read in wedges around its center, clockwise from the top, like a CSS conic gradient.
 * Null if the icon has no color to speak of.
 */
export function samplePalette(
  data: ArrayLike<number>,
  width?: number,
): IconPalette | null {
  const size = width ?? Math.round(Math.sqrt(data.length / 4));
  const middle = size / 2;
  const buckets: Bucket[] = Array.from({ length: BUCKETS }, () => ({
    count: 0,
    r: 0,
    g: 0,
    b: 0,
  }));
  const wedges: Bucket[][] = Array.from({ length: WEDGES }, () =>
    Array.from({ length: WEDGE_HUES }, () => ({ count: 0, r: 0, g: 0, b: 0 })),
  );
  let opaque = 0;
  let colored = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    opaque++;
    const [h, s, l] = toHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.25 || l < 0.1 || l > 0.9) continue;
    const bucket = buckets[Math.floor((h / 360) * BUCKETS) % BUCKETS];
    bucket.count++;
    bucket.r += data[i];
    bucket.g += data[i + 1];
    bucket.b += data[i + 2];
    colored++;

    const pixel = i / 4;
    const x = (pixel % size) + 0.5;
    const y = Math.floor(pixel / size) + 0.5;
    let angle = (Math.atan2(x - middle, middle - y) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const wedge = wedges[Math.floor((angle / 360) * WEDGES) % WEDGES];
    const within = wedge[Math.floor((h / 360) * WEDGE_HUES) % WEDGE_HUES];
    within.count++;
    within.r += data[i];
    within.g += data[i + 1];
    within.b += data[i + 2];
  }
  if (opaque === 0 || colored / opaque < 0.02) return null;

  const ranked = buckets
    .filter((bucket) => bucket.count >= colored * 0.01)
    .sort((a, b) => b.count - a.count)
    .map((bucket) => {
      const r = bucket.r / bucket.count;
      const g = bucket.g / bucket.count;
      const b = bucket.b / bucket.count;
      const [h, s, l] = toHsl(r, g, b);
      return { r, g, b, h, s, l };
    });

  const strongest: typeof ranked = [];
  for (const color of ranked) {
    if (strongest.length >= MAX_STOPS) break;
    const apart = strongest.every((other) => {
      const d = Math.abs(other.h - color.h);
      return Math.min(d, 360 - d) >= MIN_HUE_GAP;
    });
    if (apart) strongest.push(color);
  }
  if (strongest.length === 0) return null;

  const main =
    strongest.find((color) => color.l >= 0.3 && color.l <= 0.75) ??
    strongest[0];

  const ring = fillGaps(
    wedges.map((wedge) => {
      let best: Bucket | null = null;
      for (const group of wedge) {
        if (group.count > 0 && (!best || group.count > best.count)) {
          best = group;
        }
      }
      return best
        ? ([
            best.r / best.count,
            best.g / best.count,
            best.b / best.count,
          ] as Rgb)
        : null;
    }),
  );
  if (!ring) return null;

  const hues = [main, ...strongest.filter((color) => color !== main)].map(
    (color) => ({ hue: color.h, saturation: color.s }),
  );

  return {
    stops: ring.map((color) => hex(color[0], color[1], color[2])),
    gradient: conicGradient(ring),
    hue: main.h,
    saturation: main.s,
    hues,
    color: hex(main.r, main.g, main.b),
    colors: [main, ...strongest.filter((color) => color !== main)].map(
      (color) => hex(color.r, color.g, color.b),
    ),
  };
}

function hexToRgb(color: string): [number, number, number] {
  const value = parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/**
 * Every accent variable for one accent, built from the exact colors, not from their hue.
 * Hover and selection are the accent mixed into the page background, so they stay in the
 * same color in the light and the dark theme.
 */
function accentRules(name: string, colors: string[], gradient: string): string {
  const first = colors[0];
  const second = colors[1] ?? first;
  const [r, g, b] = hexToRgb(first);
  const onFirst =
    whiteContrast(r, g, b) >= 4.5 ? "rgb(255 255 255)" : "rgb(17 24 39)";
  return (
    `html:root[data-accent="${name}"]{` +
    `--primary:${first};--primary-foreground:${onFirst};--ring:${second};` +
    `--selection:color-mix(in srgb, ${first} 62%, var(--background));` +
    `--selection-foreground:var(--foreground);` +
    `--accent:color-mix(in srgb, ${first} 45%, var(--background));` +
    `--accent-foreground:var(--foreground);` +
    `--dock-accent:${first};` +
    `--sidebar-primary:${first};--sidebar-primary-foreground:${onFirst};--sidebar-ring:${second};` +
    `--sidebar-accent:color-mix(in srgb, ${first} 45%, var(--background));` +
    `--sidebar-accent-foreground:var(--foreground);` +
    `--accent-gradient:${gradient};}`
  );
}

/** CSS for the call-to-action color: the icon's main color, and its gradient. */
export function ctaCss(palette: IconPalette): string {
  const [r, g, b] = hexToRgb(palette.color);
  const on =
    whiteContrast(r, g, b) >= 4.5 ? "rgb(255 255 255)" : "rgb(17 24 39)";
  return `:root{--cta:${palette.color};--cta-foreground:${on};--cta-gradient:${palette.gradient};}`;
}

/** CSS for the "custom" accent, from a "#rrggbb" color. */
export function customAccentCss(color: string): string {
  return accentRules(
    "custom",
    [color],
    `linear-gradient(135deg, ${color}, ${color})`,
  );
}
