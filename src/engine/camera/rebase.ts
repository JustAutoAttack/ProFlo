import type { Camera } from "./camera";
import type { Rect } from "@/domain/canvas/space";

export type Size = { width: number; height: number };

/** Maps a child's coordinates into its parent's: parent = child * scale + (x, y). */
export type Affine = { scale: number; x: number; y: number };

/**
 * Enter a space: express the same view in the child's coordinates.
 * Every pixel stays where it was; only the numbers change.
 */
export function rebaseIn(camera: Camera, map: Affine): Camera {
  return {
    zoom: camera.zoom * map.scale,
    x: camera.x + map.x * camera.zoom,
    y: camera.y + map.y * camera.zoom,
  };
}

/** Leave a space: the exact inverse of rebaseIn. */
export function rebaseOut(camera: Camera, map: Affine): Camera {
  const zoom = camera.zoom / map.scale;
  return {
    zoom,
    x: camera.x - map.x * zoom,
    y: camera.y - map.y * zoom,
  };
}

/** Camera that fits `rect` inside the viewport, centered. padding < 1 leaves margin. */
export function fitRect(rect: Rect, viewport: Size, padding = 1): Camera {
  const zoom =
    Math.min(viewport.width / rect.width, viewport.height / rect.height) *
    padding;
  return {
    zoom,
    x: (viewport.width - rect.width * zoom) / 2 - rect.x * zoom,
    y: (viewport.height - rect.height * zoom) / 2 - rect.y * zoom,
  };
}

/** Camera that makes `rect` fill the viewport completely (edges may be cropped), centered. */
export function coverRect(rect: Rect, viewport: Size): Camera {
  const zoom = Math.max(
    viewport.width / rect.width,
    viewport.height / rect.height,
  );
  return {
    zoom,
    x: (viewport.width - rect.width * zoom) / 2 - rect.x * zoom,
    y: (viewport.height - rect.height * zoom) / 2 - rect.y * zoom,
  };
}

/** True when the frame covers the whole viewport, so we are effectively inside it. */
export function coversViewport(
  camera: Camera,
  frame: Rect,
  viewport: Size,
): boolean {
  const left = frame.x * camera.zoom + camera.x;
  const top = frame.y * camera.zoom + camera.y;
  const right = left + frame.width * camera.zoom;
  const bottom = top + frame.height * camera.zoom;
  return (
    left <= 0 &&
    top <= 0 &&
    right >= viewport.width &&
    bottom >= viewport.height
  );
}

/**
 * Camera between `a` and `b` at progress t (0..1). Zoom changes at a steady rate
 * (geometric), and the pan follows from the one screen point that stays fixed.
 */
export function interpolateCamera(a: Camera, b: Camera, t: number): Camera {
  const ratio = b.zoom / a.zoom;
  if (Math.abs(Math.log(ratio)) < 1e-6) {
    return { zoom: a.zoom, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  const fixedX = (a.x * b.zoom - b.x * a.zoom) / (b.zoom - a.zoom);
  const fixedY = (a.y * b.zoom - b.y * a.zoom) / (b.zoom - a.zoom);
  const zoom = a.zoom * Math.pow(ratio, t);
  const worldX = (fixedX - a.x) / a.zoom;
  const worldY = (fixedY - a.y) / a.zoom;
  return { zoom, x: fixedX - worldX * zoom, y: fixedY - worldY * zoom };
}

export function easeInOut(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}
