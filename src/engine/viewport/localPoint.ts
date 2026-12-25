import type { Point } from "@/engine/camera/camera";
import { unturnPoint } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";

/** A pointer position (client coordinates) in the canvas pixels the camera works in. */
export function localPoint(
  canvasId: string,
  bounds: DOMRect,
  client: { clientX: number; clientY: number },
): Point {
  return unturnPoint(turnOf(canvasId), bounds, {
    x: client.clientX - bounds.left,
    y: client.clientY - bounds.top,
  });
}
