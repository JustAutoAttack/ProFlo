import type { Rect, SpaceStore } from "@/domain/canvas/space";
import type { Camera } from "@/engine/camera/camera";
import type { Size } from "@/engine/camera/rebase";

export type RenderContext = {
  store: SpaceStore;
  /** The camera of the space being viewed: screen = point * zoom + (x, y). Everything is drawn in its coordinates. */
  view: Camera;
  /** The canvas pixels that can show. It starts away from 0, 0 when the view is turned. */
  viewport: Area;
};

export type Area = Size & { x?: number; y?: number };

export function toScreen(rect: Rect, view: Camera): Rect {
  return {
    x: view.x + rect.x * view.zoom,
    y: view.y + rect.y * view.zoom,
    width: rect.width * view.zoom,
    height: rect.height * view.zoom,
  };
}

export function isOffScreen(s: Rect, viewport: Area): boolean {
  const { x = 0, y = 0 } = viewport;
  return (
    s.x > x + viewport.width ||
    s.y > y + viewport.height ||
    s.x + s.width < x ||
    s.y + s.height < y
  );
}
