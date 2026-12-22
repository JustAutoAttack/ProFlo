import {
  placementsIn,
  type Id,
  type LibraryState,
} from "@/domain/library/library";
import { unionRect, type Rect } from "@/domain/canvas/space";
import type { Point } from "../selection/actionHelpers";

/**
 * Lays rects out as one block, keeping their arrangement: centered on `at` if given,
 * otherwise to the right of what the space already holds.
 */
export function layoutRight(
  library: LibraryState,
  target: Id,
  rects: Rect[],
  exclude: Id[],
  at: Point | null = null,
): Rect[] {
  const box = unionRect(rects);
  const existing = placementsIn(library, target).filter(
    (placement) => !exclude.includes(placement.id),
  );
  const origin = at
    ? { x: at.x - box.width / 2, y: at.y - box.height / 2 }
    : existing.length > 0
      ? {
          x:
            Math.max(
              ...existing.map(
                (placement) => placement.rect.x + placement.rect.width,
              ),
            ) + 50,
          y: Math.min(...existing.map((placement) => placement.rect.y)),
        }
      : { x: 0, y: 0 };
  return rects.map((rect) => ({
    ...rect,
    x: origin.x + rect.x - box.x,
    y: origin.y + rect.y - box.y,
  }));
}
