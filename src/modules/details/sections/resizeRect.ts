import { MIN_SIZE } from "@/engine/geometry/items";
import type { Rect } from "@/domain/canvas/space";

/** Resize one axis around the rect's center, optionally keeping proportions. Null if too small. */
export function resizeAroundCenter(
  rect: Rect,
  axis: "w" | "h",
  typed: number,
  locked: boolean,
): Rect | null {
  const { x, y, width, height } = rect;
  let nw = axis === "w" ? typed : width;
  let nh = axis === "h" ? typed : height;
  if (locked) {
    if (axis === "w") nh = (typed * height) / width;
    else nw = (typed * width) / height;
  }
  if (nw < MIN_SIZE || nh < MIN_SIZE) return null;
  const cx = x + width / 2;
  const cy = y + height / 2;
  return { x: cx - nw / 2, y: cy - nh / 2, width: nw, height: nh };
}
