import type { Placement } from "@/domain/library/library";

export type Crop = NonNullable<Placement["crop"]>;
export type Edges = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** At least this much of the picture must stay visible, in percent. */
export const MIN_VISIBLE = 5;

export const round = (n: number) => Math.round(n * 10) / 10;

/** What is cut from each edge, in percent. */
export function edgesFromCrop(crop: Crop | null | undefined): Edges {
  const c = crop ?? { x: 0, y: 0, width: 1, height: 1 };
  return {
    left: round(c.x * 100),
    top: round(c.y * 100),
    right: round((1 - c.x - c.width) * 100),
    bottom: round((1 - c.y - c.height) * 100),
  };
}

/** The crop for a set of edges, or null when nothing is cut. */
export function cropFromEdges(edges: Edges): Crop | null {
  const { left, top, right, bottom } = edges;
  if (left + top + right + bottom === 0) return null;
  return {
    x: left / 100,
    y: top / 100,
    width: 1 - (left + right) / 100,
    height: 1 - (top + bottom) / 100,
  };
}

/** How much more can be cut from an edge, given the opposite edge. */
export const room = (a: number, b: number) => 100 - MIN_VISIBLE - a - b;

/** Typed percent, clamped and rounded, or null when it isn't a number. */
export function parsePercent(
  text: string,
  min: number,
  max: number,
): number | null {
  const typed = Number(text);
  if (text.trim() === "" || !Number.isFinite(typed)) return null;
  return round(Math.min(max, Math.max(min, typed)));
}
