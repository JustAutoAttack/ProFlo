import type { SpaceStore } from "@/domain/canvas/space";
import { homeCameraFor } from "./nav";
import { fitRect, type Size } from "./rebase";

export const ROOT_FLOOR = 0.4; // the root may zoom out to this fraction of "everything fits"
export const INNER_FLOOR = 0.1; // inside a space you may zoom out well past its contents
export const MAX_REL_ZOOM = 32; // hard stop inside a space: 3200% of its home view

/** The lowest zoom allowed in the space at the end of `path`. */
export function zoomFloorFor(
  store: SpaceStore,
  path: string[],
  viewport: Size,
) {
  const home = homeCameraFor(store, path, viewport);
  return home
    ? home.zoom * INNER_FLOOR
    : fitRect(store.spaces[store.rootId].bounds, viewport).zoom * ROOT_FLOOR;
}

/** The zoom that counts as 100%: a space's home view, or everything fitted at Home. */
export function zoomBaseFor(store: SpaceStore, path: string[], viewport: Size) {
  const home = homeCameraFor(store, path, viewport);
  return home
    ? home.zoom
    : fitRect(store.spaces[store.rootId].bounds, viewport, 0.9).zoom;
}
