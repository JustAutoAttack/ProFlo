import type { SavedNav } from "@/domain/canvas/session";
import { findChildItem, type SpaceStore } from "@/domain/canvas/space";
import type { Camera } from "./camera";
import type { Size } from "./rebase";
import { homeCamera } from "./unfold";

/** Which space we are in (ids from the root down) and the camera in that space's own coordinates. */
export type Nav = { path: string[]; camera: Camera };

export function currentSpace(store: SpaceStore, path: string[]) {
  return store.spaces[path[path.length - 1]];
}

/** The part of a path that still holds: each space exists and still sits in the one before it. */
export function validPath(store: SpaceStore, path: string[]): string[] {
  let kept = 1;
  while (
    kept < path.length &&
    store.spaces[path[kept]] &&
    findChildItem(store.spaces[path[kept - 1]], path[kept])
  ) {
    kept++;
  }
  return kept === path.length ? path : path.slice(0, kept);
}

/** The path itself if it starts at the root and each space really sits in the one before it. Otherwise null. */
export function validChain(store: SpaceStore, ids: string[]): string[] | null {
  if (ids.length === 0 || ids[0] !== store.rootId) return null;
  for (let i = 1; i < ids.length; i++) {
    const parent = store.spaces[ids[i - 1]];
    if (!parent || !findChildItem(parent, ids[i])) return null;
  }
  return ids.every((id) => store.spaces[id]) ? ids : null;
}

/** Where the person left off, if that place still exists. */
export function restoreNav(store: SpaceStore, saved: SavedNav): Nav | null {
  const path = validChain(store, saved.path.map(String));
  return path ? { path, camera: { ...saved.camera } } : null;
}

/** The camera you land on when entering the current space, or null at the root. */
export function homeCameraFor(
  store: SpaceStore,
  path: string[],
  viewport: Size,
): Camera | null {
  if (path.length < 2) return null;
  const child = currentSpace(store, path);
  const item = findChildItem(store.spaces[path[path.length - 2]], child.id);
  return item ? homeCamera(child, item.home, viewport) : null;
}

export function isClose(a: Camera, b: Camera): boolean {
  return (
    Math.abs(Math.log(a.zoom / b.zoom)) < 0.003 &&
    Math.abs(a.x - b.x) < 1.5 &&
    Math.abs(a.y - b.y) < 1.5
  );
}
