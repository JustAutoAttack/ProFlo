import type { Point } from "@/engine/camera/camera";
import type { Area } from "@/stores/canvas/area";

/** True if a point in the space falls inside the selection box, turned or not. */
export function inArea(area: Area, point: Point): boolean {
  const { x, y, width, height } = area.rect;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const a = (-area.degrees * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  return (
    Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= width / 2 &&
    Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= height / 2
  );
}
