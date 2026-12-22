import type { Rect, SpaceStore } from "@/domain/canvas/space";
import type { Camera } from "@/engine/camera/camera";
import type { Size } from "@/engine/camera/rebase";

export type RenderContext = {
  store: SpaceStore;
  /** The camera of the space being viewed: screen = point * zoom + (x, y). Everything is drawn in its coordinates. */
  view: Camera;
  viewport: Size;
};

export function toScreen(rect: Rect, view: Camera): Rect {
  return {
    x: view.x + rect.x * view.zoom,
    y: view.y + rect.y * view.zoom,
    width: rect.width * view.zoom,
    height: rect.height * view.zoom,
  };
}

export function isOffScreen(s: Rect, viewport: Size): boolean {
  return (
    s.x > viewport.width ||
    s.y > viewport.height ||
    s.x + s.width < 0 ||
    s.y + s.height < 0
  );
}
