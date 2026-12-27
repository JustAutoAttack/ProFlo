import { useMemo } from "react";
import type { Rect } from "@/domain/canvas/space";
import type { Camera } from "@/engine/camera/camera";
import type { Area } from "@/engine/scene/renderContext";
import { MIN_GRID_PX } from "@/engine/scene/spaceStyle";

/**
 * How a grid is drawn at one zoom. `cell` is the on-screen spacing in pixels. Lines are
 * numbered from the space's origin: even lines are always drawn, odd lines are drawn at
 * `oddAlpha` (0 to 1). When the cells would get too small, the odd lines fade out and the
 * spacing doubles, so the grid thins out smoothly instead of jumping.
 */
export type GridSteps = { cell: number; oddAlpha: number };

/** A box in the coordinates the lines are drawn in. */
type Span = { x0: number; y0: number; x1: number; y1: number };

/** Safety cap on lines per direction. Real grids stay far below it. */
const MAX_LINES = 2000;

export function gridSteps(
  rawPx: number,
  min: number = MIN_GRID_PX,
): GridSteps | null {
  if (!(rawPx > 0) || !Number.isFinite(rawPx)) return null;
  // Big enough to read: every line, nothing fading
  if (rawPx >= 2 * min) return { cell: rawPx, oddAlpha: 1 };
  // Doubling keeps every kept line on a line of the finer grid
  const cell =
    rawPx >= min ? rawPx : rawPx * 2 ** Math.ceil(Math.log2(min / rawPx));
  // At the readable limit the odd lines are gone, and at twice that they are full
  return { cell, oddAlpha: Math.log2(cell / min) };
}

const parityOf = (k: number) => ((k % 2) + 2) % 2;

/**
 * Path data for the lines of one parity inside `span`. Line k sits at origin + k * cell,
 * so a line keeps its number (and its parity) while the view pans.
 */
export function gridPath(
  span: Span,
  originX: number,
  originY: number,
  cell: number,
  parity: 0 | 1,
  snap: boolean,
): string {
  if (!(cell > 0)) return "";
  const at = (v: number) => (snap ? Math.floor(v) + 0.5 : v);
  const kx0 = Math.ceil((span.x0 - originX) / cell);
  const kx1 = Math.floor((span.x1 - originX) / cell);
  const ky0 = Math.ceil((span.y0 - originY) / cell);
  const ky1 = Math.floor((span.y1 - originY) / cell);
  if (kx1 - kx0 > MAX_LINES || ky1 - ky0 > MAX_LINES) return "";

  const parts: string[] = [];
  for (let k = kx0; k <= kx1; k++) {
    if (parityOf(k) !== parity) continue;
    const x = at(originX + k * cell);
    parts.push(`M${x} ${span.y0}V${span.y1}`);
  }
  for (let k = ky0; k <= ky1; k++) {
    if (parityOf(k) !== parity) continue;
    const y = at(originY + k * cell);
    parts.push(`M${span.x0} ${y}H${span.x1}`);
  }
  return parts.join("");
}

type ScreenGridProps = {
  steps: GridSteps;
  camera: Camera;
  size: Area;
  color: string;
};

/** The grid of the space you are in, drawn in screen pixels. */
export function ScreenGrid({ steps, camera, size, color }: ScreenGridProps) {
  const { x = 0, y = 0, width, height } = size;
  // The lines repeat every two cells, so panning only slides them: the paths are built
  // again only when the zoom or the size changes
  const period = steps.cell * 2;
  const drawOdd = steps.oddAlpha > 0.01;
  const [even, odd] = useMemo(() => {
    const span: Span = {
      x0: x - period,
      y0: y - period,
      x1: x + width,
      y1: y + height,
    };
    return [
      gridPath(span, 0, 0, steps.cell, 0, true),
      drawOdd ? gridPath(span, 0, 0, steps.cell, 1, true) : "",
    ];
  }, [x, y, width, height, period, steps.cell, drawOdd]);
  const slideX = Math.round(((camera.x % period) + period) % period);
  const slideY = Math.round(((camera.y % period) + period) % period);
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: x - period,
        top: y - period,
        transform: `translate3d(${slideX}px, ${slideY}px, 0)`,
      }}
      width={width + period}
      height={height + period}
      viewBox={`${x - period} ${y - period} ${width + period} ${height + period}`}
    >
      <path
        d={even}
        fill="none"
        stroke={color}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
      {odd && (
        <path
          d={odd}
          fill="none"
          stroke={color}
          strokeWidth={1}
          strokeOpacity={steps.oddAlpha}
          shapeRendering="crispEdges"
        />
      )}
    </svg>
  );
}

/**
 * The part of a frame that is on screen, in the frame's own coordinates (its top left is
 * 0, 0). Turns the viewport corners back by the frame's rotation, so a turned frame is
 * covered too. Null when none of it shows.
 */
function visibleSpan(
  rect: Rect,
  rotation: number,
  view: Camera,
  viewport: Area,
): Span | null {
  const { x: left = 0, y: top = 0 } = viewport;
  const right = left + viewport.width;
  const bottom = top + viewport.height;
  const r = (-rotation * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [sx, sy] of [
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom],
  ]) {
    const dx = (sx - view.x) / view.zoom - cx;
    const dy = (sy - view.y) / view.zoom - cy;
    const lx = cx + dx * cos - dy * sin - rect.x;
    const ly = cy + dx * sin + dy * cos - rect.y;
    x0 = Math.min(x0, lx);
    x1 = Math.max(x1, lx);
    y0 = Math.min(y0, ly);
    y1 = Math.max(y1, ly);
  }
  const span = {
    x0: Math.max(0, x0),
    y0: Math.max(0, y0),
    x1: Math.min(rect.width, x1),
    y1: Math.min(rect.height, y1),
  };
  return span.x0 < span.x1 && span.y0 < span.y1 ? span : null;
}

type FrameGridProps = {
  steps: GridSteps;
  /** The frame, in the coordinates of the space it sits in. */
  rect: Rect;
  rotation: number;
  /** Where the child space's origin is, relative to the frame's top left. */
  origin: { x: number; y: number };
  view: Camera;
  viewport: Area;
  color: string;
  opacity: number;
  radius: number;
};

/** The grid of a child space seen from outside, drawn inside its frame in the parent's units. */
export function FrameGrid({
  steps,
  rect,
  rotation,
  origin,
  view,
  viewport,
  color,
  opacity,
  radius,
}: FrameGridProps) {
  const span = visibleSpan(rect, rotation, view, viewport);
  if (!span) return null;
  // The steps are in screen pixels, but this is drawn in the parent's units
  const cell = steps.cell / view.zoom;
  const line = 1 / view.zoom;
  const even = gridPath(span, origin.x, origin.y, cell, 0, false);
  const odd =
    steps.oddAlpha > 0.01
      ? gridPath(span, origin.x, origin.y, cell, 1, false)
      : "";
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ opacity, borderRadius: radius }}
    >
      <svg
        aria-hidden
        className="absolute top-0 left-0"
        width={rect.width}
        height={rect.height}
      >
        <path
          d={even}
          fill="none"
          stroke={color}
          strokeWidth={line}
          shapeRendering="crispEdges"
        />
        {odd && (
          <path
            d={odd}
            fill="none"
            stroke={color}
            strokeWidth={line}
            strokeOpacity={steps.oddAlpha}
            shapeRendering="crispEdges"
          />
        )}
      </svg>
    </div>
  );
}
