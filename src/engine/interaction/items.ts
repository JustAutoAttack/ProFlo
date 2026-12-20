import type { Rect, SpaceItem, SpaceStore } from "../../model/space";
import type { Point } from "../camera/camera";

export const HANDLE_PX = 10; // resize handle size on screen
export const MIN_SIZE = 20; // smallest width or height, in the space's own units
const MIN_EDGE_PX = 28; // edge handles only appear when that side is at least this long on screen

export type HandleId = "nw" | "ne" | "se" | "sw" | "n" | "e" | "s" | "w";

/** Corners first, so they win where handles overlap on a small item. */
export const HANDLES: HandleId[] = ["nw", "ne", "se", "sw", "n", "e", "s", "w"];

export type DragState = {
  mode: "move" | "resize";
  /** Which handle a resize started from. */
  handle?: HandleId;
  start: Point;
  origins: Record<string, Rect>;
  rects: Record<string, Rect>;
  /** The space the drag started in, the one it is in now, and the items being carried. */
  fromSpace: string;
  space: string;
  carried: SpaceItem[];
  /** Last pointer position on screen. */
  screen: Point;
  /** True while the view glides into a space, when the drag waits. */
  suspended: boolean;
};
export type Menu = {
  x: number;
  y: number;
  world: Point;
  target: SpaceItem | null;
};
export type Renaming = { object: number; title: string; x: number; y: number };

/**
 * A world point turned back by an item's rotation, around the center of its rect, so it can be
 * tested against the unturned rect. Rotation is in degrees, clockwise, like CSS rotate().
 */
export function toItemFrame(point: Point, rect: Rect, rotation: number): Point {
  if (!rotation) return point;
  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;
  return { x: cx + dx * cos + dy * sin, y: cy - dx * sin + dy * cos };
}

export function hitItem(items: SpaceItem[], world: Point): SpaceItem | null {
  let hit: SpaceItem | null = null;
  for (const item of items) {
    const r = item.home;
    const p = toItemFrame(world, r, item.rotation ?? 0);
    if (
      p.x >= r.x &&
      p.x <= r.x + r.width &&
      p.y >= r.y &&
      p.y <= r.y + r.height
    ) {
      hit = item; // later items draw on top, so the last hit wins
    }
  }
  return hit;
}

/** Where a handle sits on an unturned rect. */
export function handlePoint(rect: Rect, id: HandleId): Point {
  const x = id.includes("w")
    ? rect.x
    : id.includes("e")
      ? rect.x + rect.width
      : rect.x + rect.width / 2;
  const y = id.includes("n")
    ? rect.y
    : id.includes("s")
      ? rect.y + rect.height
      : rect.y + rect.height / 2;
  return { x, y };
}

/** The handles worth showing: corners always, edges only when that side is long enough. */
export function visibleHandles(rect: Rect, zoom: number): HandleId[] {
  return HANDLES.filter((id) => {
    if (id === "n" || id === "s") return rect.width * zoom >= MIN_EDGE_PX;
    if (id === "e" || id === "w") return rect.height * zoom >= MIN_EDGE_PX;
    return true;
  });
}

/** The handle under `local`, a point already turned back into the item's own frame. */
export function hitHandle(
  rect: Rect,
  local: Point,
  zoom: number,
): HandleId | null {
  const reach = 8 / zoom;
  for (const id of visibleHandles(rect, zoom)) {
    const p = handlePoint(rect, id);
    if (Math.abs(local.x - p.x) <= reach && Math.abs(local.y - p.y) <= reach) {
      return id;
    }
  }
  return null;
}

/**
 * The rect after dragging `handle` by `delta` (a movement in canvas units). Works in the item's
 * own frame, so a turned item resizes along its own edges and the opposite edge stays put.
 * Free by default; `keepAspect` locks the proportions. With `snapStep` above 0 (percent), each
 * side moves in whole steps of that percent of its starting length.
 */
export function resizeRect(
  origin: Rect,
  handle: HandleId,
  delta: Point,
  rotation: number,
  keepAspect: boolean,
  snapStep: number,
  min: number,
): Rect {
  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const local = {
    x: delta.x * cos + delta.y * sin,
    y: -delta.x * sin + delta.y * cos,
  };

  // Which sides this handle moves: +1 the far side, -1 the near side, 0 neither
  const sx = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
  const sy = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;
  const ow = origin.width;
  const oh = origin.height;

  let w = ow + sx * local.x;
  let h = oh + sy * local.y;
  if (snapStep > 0) {
    const unit = snapStep / 100;
    if (sx !== 0) w = ow * Math.round(w / ow / unit) * unit;
    if (sy !== 0) h = oh * Math.round(h / oh / unit) * unit;
  }

  if (keepAspect) {
    let scale =
      sx !== 0 && sy !== 0
        ? Math.max(w / ow, h / oh)
        : sx !== 0
          ? w / ow
          : h / oh;
    scale = Math.max(scale, min / Math.min(ow, oh));
    w = ow * scale;
    h = oh * scale;
  } else {
    w = Math.max(w, min);
    h = Math.max(h, min);
  }

  // The opposite side stays put, so the center moves half the change, in the item's own frame
  const lc = { x: (sx * (w - ow)) / 2, y: (sy * (h - oh)) / 2 };
  const cx = origin.x + ow / 2;
  const cy = origin.y + oh / 2;
  const center = {
    x: cx + lc.x * cos - lc.y * sin,
    y: cy + lc.x * sin + lc.y * cos,
  };
  return { x: center.x - w / 2, y: center.y - h / 2, width: w, height: h };
}

export function sameRect(a: Rect, b: Rect): boolean {
  return (
    a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
  );
}

export function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

export function rectFromPoints(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}

/** Adds the rest of every group that any of the ids belongs to, so a group is always selected whole. */
export function withGroups(items: SpaceItem[], ids: string[]): string[] {
  const groups = new Set<number>();
  for (const item of items) {
    if (ids.includes(item.id) && item.group != null) groups.add(item.group);
  }
  return items
    .filter(
      (item) =>
        ids.includes(item.id) || (item.group != null && groups.has(item.group)),
    )
    .map((item) => item.id);
}

/** The space path down to the space holding an item, and the item itself. */
export function findItem(
  store: SpaceStore,
  itemId: string,
): { path: string[]; item: SpaceItem } | null {
  const seen = new Set<string>();
  function visit(path: string[]): { path: string[]; item: SpaceItem } | null {
    const id = path[path.length - 1];
    if (seen.has(id)) return null;
    seen.add(id);
    for (const item of store.spaces[id].items) {
      if (item.id === itemId) return { path, item };
      if (item.kind === "space") {
        const found = visit([...path, item.spaceId]);
        if (found) return found;
      }
    }
    return null;
  }
  return visit([store.rootId]);
}
