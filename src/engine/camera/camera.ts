import type { Camera, Point } from "@/domain/canvas/geometry";

// Re-exported so every engine importer keeps working unchanged.
export type { Camera, Point };

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 50;

export function worldToScreen(camera: Camera, point: Point): Point {
  return {
    x: point.x * camera.zoom + camera.x,
    y: point.y * camera.zoom + camera.y,
  };
}

export function screenToWorld(camera: Camera, point: Point): Point {
  return {
    x: (point.x - camera.x) / camera.zoom,
    y: (point.y - camera.y) / camera.zoom,
  };
}

export function pan(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, x: camera.x + dx, y: camera.y + dy };
}

/**
 * Zoom while keeping the world point under `anchor` (screen space) fixed.
 * The zoom stays between `min` and `max`. A caller whose own floor is below MIN_ZOOM
 * passes it as `min`, or the camera could never reach that floor.
 */
export function zoomAt(
  camera: Camera,
  anchor: Point,
  factor: number,
  min: number = MIN_ZOOM,
  max: number = MAX_ZOOM,
): Camera {
  const zoom = Math.min(max, Math.max(min, camera.zoom * factor));
  const world = screenToWorld(camera, anchor);
  return {
    zoom,
    x: anchor.x - world.x * zoom,
    y: anchor.y - world.y * zoom,
  };
}
