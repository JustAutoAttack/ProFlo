import type { DrawingData } from "@/domain/canvas/annotations";
import type { Rect } from "@/domain/canvas/space";
import type { Point } from "@/engine/camera/camera";

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * True when a circle of `radius` (world units) at `world` touches an actual stroke of the
 * drawing, not just its bounding box. Stroke widths count.
 */
export function drawingHit(
  home: Rect,
  rotation: number,
  data: DrawingData,
  world: Point,
  radius: number,
): boolean {
  let p = world;
  if (rotation) {
    const cx = home.x + home.width / 2;
    const cy = home.y + home.height / 2;
    const r = (-rotation * Math.PI) / 180;
    const dx = world.x - cx;
    const dy = world.y - cy;
    p = {
      x: cx + dx * Math.cos(r) - dy * Math.sin(r),
      y: cy + dx * Math.sin(r) + dy * Math.cos(r),
    };
  }
  const sx = home.width / Math.max(data.width, 1e-6);
  const sy = home.height / Math.max(data.height, 1e-6);
  for (const stroke of data.strokes) {
    const pts = stroke.points;
    if (pts.length < 2) continue;
    const reach = (stroke.size * (sx + sy)) / 4 + radius;
    const at = (i: number): Point => ({
      x: home.x + pts[2 * i] * sx,
      y: home.y + pts[2 * i + 1] * sy,
    });
    const n = Math.floor(pts.length / 2);
    if (n === 1) {
      const a = at(0);
      if (Math.hypot(p.x - a.x, p.y - a.y) <= reach) return true;
      continue;
    }
    for (let i = 0; i < n - 1; i++) {
      if (distToSegment(p, at(i), at(i + 1)) <= reach) return true;
    }
  }
  return false;
}
