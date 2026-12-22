import type { TextData } from "@/domain/canvas/annotations";

let probe: HTMLDivElement | null = null;
const cache = new Map<string, number>();

/** A hidden box with the same text rules as the drawn one, used only to measure. */
function node(): HTMLDivElement {
  if (probe && probe.isConnected) return probe;
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    visibility: "hidden",
    pointerEvents: "none",
    boxSizing: "border-box",
    overflow: "hidden",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    lineHeight: "1.3",
  });
  document.body.appendChild(el);
  probe = el;
  return el;
}

/**
 * The largest font size, in the box's own units, at which the text still fits the box.
 * Empty text keeps the stored size. Padding and border scale with the font, as when drawn.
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
    width.toFixed(2),
    height.toFixed(2),
    data.text,
  ].join("|");
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const el = node();
  el.textContent = data.text;
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.style.fontWeight = data.bold ? "700" : "400";
  el.style.fontStyle = data.italic ? "italic" : "normal";

  const fits = (size: number) => {
    el.style.fontSize = `${size}px`;
    el.style.padding = `${size * 0.3}px`;
    el.style.border = data.showStroke
      ? `${Math.max(size * 0.06, 0.5)}px solid transparent`
      : "none";
    return (
      el.scrollHeight <= el.clientHeight + 0.5 &&
      el.scrollWidth <= el.clientWidth + 0.5
    );
  };

  let lo = 1;
  let hi = Math.max(height, 8);
  let best: number;
  if (fits(hi)) best = hi;
  else if (!fits(lo)) best = lo;
  else {
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    best = lo;
  }
  best = Math.floor(best * 100) / 100;

  if (cache.size > 800) cache.clear();
  cache.set(key, best);
  return best;
}
