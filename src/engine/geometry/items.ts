import { unionRect, type Rect, type SpaceItem } from "@/domain/canvas/space";
import type { Point } from "@/engine/camera/camera";
import { centerOf, orbit, rotateAbout } from "@/engine/camera/turn";
import { drawingHit } from "./drawing";
import { shapeContains } from "@/domain/canvas/shapes";

export const HANDLE_PX = 10;
export const MIN_SIZE = 20;
/** How close, in screen pixels, the pointer must be to a stroke to pick its drawing. */
const STROKE_REACH_PX = 6;
const MIN_EDGE_PX = 28;

export type HandleId = "nw" | "ne" | "se" | "sw" | "n" | "e" | "s" | "w";

export const HANDLES: HandleId[] = ["nw", "ne", "se", "sw", "n", "e", "s", "w"];

export function toItemFrame(point: Point, rect: Rect, rotation: number): Point {
  if (!rotation) return point;

  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;

  return {
    x: cx + dx * cos + dy * sin,
    y: cy - dx * sin + dy * cos,
  };
}

export function hitItem(
  items: SpaceItem[],
  world: Point,
  zoom = 1,
): SpaceItem | null {
  let hit: SpaceItem | null = null;

  for (const item of items) {
    const r = item.home;

    if (item.kind === "drawing") {
      const reach = STROKE_REACH_PX / zoom;
      if (drawingHit(r, item.rotation ?? 0, item.drawing, world, reach)) {
        hit = item;
      }
      continue;
    }

    const p = toItemFrame(world, r, item.rotation ?? 0);

    if (item.kind === "shape") {
      const reach = STROKE_REACH_PX / zoom;
      const x = p.x - r.x;
      const y = p.y - r.y;
      if (shapeContains(item.shape, r.width, r.height, x, y, reach)) {
        hit = item;
      }
      continue;
    }

    if (
      p.x >= r.x &&
      p.x <= r.x + r.width &&
      p.y >= r.y &&
      p.y <= r.y + r.height
    ) {
      hit = item;
    }
  }

  return hit;
}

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

export function visibleHandles(rect: Rect, zoom: number): HandleId[] {
  return HANDLES.filter((id) => {
    if (id === "n" || id === "s") return rect.width * zoom >= MIN_EDGE_PX;
    if (id === "e" || id === "w") return rect.height * zoom >= MIN_EDGE_PX;
    return true;
  });
}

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

  const lc = {
    x: (sx * (w - ow)) / 2,
    y: (sy * (h - oh)) / 2,
  };

  const cx = origin.x + ow / 2;
  const cy = origin.y + oh / 2;

  const center = {
    x: cx + lc.x * cos - lc.y * sin,
    y: cy + lc.x * sin + lc.y * cos,
  };

  return {
    x: center.x - w / 2,
    y: center.y - h / 2,
    width: w,
    height: h,
  };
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

export function selectionBounds(
  items: { rect: Rect; rotation: number }[],
): Rect {
  return unionRect(
    items.map(({ rect, rotation }) => {
      const rad = (rotation * Math.PI) / 180;
      const cos = Math.abs(Math.cos(rad));
      const sin = Math.abs(Math.sin(rad));
      const width = rect.width * cos + rect.height * sin;
      const height = rect.width * sin + rect.height * cos;

      return {
        x: rect.x + (rect.width - width) / 2,
        y: rect.y + (rect.height - height) / 2,
        width,
        height,
      };
    }),
  );
}

/** The box around items, measured in a frame turned by `degrees`. */
export function frameBounds(
  parts: { rect: Rect; rotation: number }[],
  degrees: number,
): Rect {
  if (!degrees) return selectionBounds(parts);
  const zero = { x: 0, y: 0 };
  const box = selectionBounds(
    parts.map(({ rect, rotation }) => ({
      rect: orbit(rect, -degrees, zero),
      rotation: rotation - degrees,
    })),
  );
  return orbit(box, degrees, zero);
}

/** True when two rotated rects overlap (separating axis test). */
export function rotatedOverlap(
  a: Rect,
  aDegrees: number,
  b: Rect,
  bDegrees: number,
): boolean {
  const corners = (r: Rect, d: number) =>
    [
      { x: r.x, y: r.y },
      { x: r.x + r.width, y: r.y },
      { x: r.x + r.width, y: r.y + r.height },
      { x: r.x, y: r.y + r.height },
    ].map((p) => rotateAbout(p, d, centerOf(r)));
  const first = corners(a, aDegrees);
  const second = corners(b, bDegrees);
  return [aDegrees, aDegrees + 90, bDegrees, bDegrees + 90].every((d) => {
    const rad = (d * Math.PI) / 180;
    const span = (points: Point[]) => {
      const v = points.map((p) => p.x * Math.cos(rad) + p.y * Math.sin(rad));
      return [Math.min(...v), Math.max(...v)];
    };
    const [a0, a1] = span(first);
    const [b0, b1] = span(second);
    return a0 < b1 && b0 < a1;
  });
}

export function hitCorner(
  box: Rect,
  point: Point,
  zoom: number,
): HandleId | null {
  const id = hitHandle(box, point, zoom);
  return id && id.length === 2 ? id : null;
}

export function scaleGroup(
  origins: Record<string, Rect>,
  box: Rect,
  handle: HandleId,
  delta: Point,
  snapStep: number,
  min: number,
): Record<string, Rect> {
  const sx = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
  const sy = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;

  const horizontalOnly = sx !== 0 && sy === 0;
  const verticalOnly = sy !== 0 && sx === 0;

  let factor: number;

  if (horizontalOnly) {
    factor = 1 + (sx * delta.x) / box.width;

    if (snapStep > 0) {
      const unit = snapStep / 100;
      factor = Math.round(factor / unit) * unit;
    }

    factor = Math.max(factor, Math.min(1, min / box.width));

    const anchorX = sx === 1 ? box.x : box.x + box.width;

    return Object.fromEntries(
      Object.entries(origins).map(([id, r]) => [
        id,
        {
          x: anchorX + (r.x - anchorX) * factor,
          y: r.y,
          width: r.width * factor,
          height: r.height,
        },
      ]),
    );
  }

  if (verticalOnly) {
    factor = 1 + (sy * delta.y) / box.height;

    if (snapStep > 0) {
      const unit = snapStep / 100;
      factor = Math.round(factor / unit) * unit;
    }

    factor = Math.max(factor, Math.min(1, min / box.height));

    const anchorY = sy === 1 ? box.y : box.y + box.height;

    return Object.fromEntries(
      Object.entries(origins).map(([id, r]) => [
        id,
        {
          x: r.x,
          y: anchorY + (r.y - anchorY) * factor,
          width: r.width,
          height: r.height * factor,
        },
      ]),
    );
  }

  // Corner handles retain the existing proportional group scaling.
  factor =
    1 +
    (sx * delta.x * box.width + sy * delta.y * box.height) /
      (box.width ** 2 + box.height ** 2);

  if (snapStep > 0) {
    const unit = snapStep / 100;
    factor = Math.round(factor / unit) * unit;
  }

  // The limit is on the whole selection, so one small item cannot block it
  factor = Math.max(factor, Math.min(1, min / Math.max(box.width, box.height)));

  const anchor = {
    x: sx === 1 ? box.x : box.x + box.width,
    y: sy === 1 ? box.y : box.y + box.height,
  };

  return Object.fromEntries(
    Object.entries(origins).map(([id, r]) => [
      id,
      {
        x: anchor.x + (r.x - anchor.x) * factor,
        y: anchor.y + (r.y - anchor.y) * factor,
        width: r.width * factor,
        height: r.height * factor,
      },
    ]),
  );
}
