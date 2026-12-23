import { wrapStyle, type TextData } from "@/domain/canvas/annotations";

/** Text is measured with the box's longer side at this many pixels, whatever its real size. */
const MEASURE_PX = 1000;

let probe: { box: HTMLDivElement; words: HTMLDivElement } | null = null;
const cache = new Map<string, number>();

/** A hidden copy of the drawn text, used only to measure. */
function nodes() {
  if (probe && probe.box.isConnected) return probe;
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  Object.assign(box.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    visibility: "hidden",
    pointerEvents: "none",
  });
  const words = document.createElement("div");
  words.style.lineHeight = "1.3";
  box.appendChild(words);
  document.body.appendChild(box);
  probe = { box, words };
  return probe;
}

/**
 * The largest font size, in the box's own units, at which the text fits the box both across
 * and down. Empty text keeps the stored size. Padding and border scale with the font, as when drawn.
 */
export function fitFontSize(
  data: TextData,
  width: number,
  height: number,
): number {
  if (
    typeof document === "undefined" ||
    data.text.trim() === "" ||
    width <= 0 ||
    height <= 0
  ) {
    return data.size;
  }
  const key = [
    data.bold ? 1 : 0,
    data.italic ? 1 : 0,
    data.showStroke ? 1 : 0,
    data.wrap ?? "auto",
    width.toPrecision(7),
    height.toPrecision(7),
    data.text,
  ].join("|");
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  // A box made at high zoom is tiny in its own units, too small for the browser to measure
  const scale = MEASURE_PX / Math.max(width, height);
  const across = width * scale;
  const down = height * scale;

  const { words } = nodes();
  words.textContent = data.text;
  words.style.fontWeight = data.bold ? "700" : "400";
  words.style.fontStyle = data.italic ? "italic" : "normal";
  Object.assign(words.style, wrapStyle(data.wrap));

  const fits = (size: number) => {
    const border = data.showStroke ? Math.max(size * 0.06, 0.5 * scale) : 0;
    const inset = 2 * (size * 0.3 + border);
    const room = across - inset;
    if (room <= 0) return false;
    words.style.fontSize = `${size}px`;
    // Without wrapping the words take their own width, so that it can be compared
    words.style.width = data.wrap === "none" ? "max-content" : `${room}px`;
    const wide =
      data.wrap === "none"
        ? words.getBoundingClientRect().width
        : words.scrollWidth;
    const tall = words.getBoundingClientRect().height;
    return wide <= room + 0.5 && tall <= down - inset + 0.5;
  };

  let lo = 1;
  let hi = down;
  let best: number;
  if (fits(hi)) best = hi;
  else if (!fits(lo)) best = lo;
  else {
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    best = lo;
  }
  best /= scale;

  if (cache.size > 800) cache.clear();
  cache.set(key, best);
  return best;
}
