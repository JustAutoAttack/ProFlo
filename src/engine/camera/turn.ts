import {
  NO_TURN,
  type Camera,
  type Point,
  type Turn,
} from "@/domain/canvas/geometry";
import type { Rect } from "@/domain/canvas/space";
import type { Size } from "./rebase";

// Re-exported so every engine importer keeps working unchanged.
export { NO_TURN, type Turn };

/**
 * How the view is turned and mirrored about the middle of the viewport. It is applied on top
 * of the camera, so the camera, hit testing and drawing all keep working in unturned
 * "canvas pixels", and only pointer positions have to be mapped back. Mirroring comes first,
 * then the rotation (degrees, clockwise).
 */
export type FlipAxis = "horizontal" | "vertical";

const wrap = (angle: number) => ((angle % 360) + 360) % 360;

export const isTurned = (turn: Turn) => turn.angle !== 0 || turn.flipped;

export const rotated = (turn: Turn, degrees: number): Turn => ({
  ...turn,
  angle: wrap(turn.angle + degrees),
});

/** Mirrors what is on screen now, whatever the angle: left to right, or top to bottom. */
export const mirrored = (turn: Turn, axis: FlipAxis): Turn => ({
  angle: wrap((axis === "horizontal" ? 0 : 180) - turn.angle),
  flipped: !turn.flipped,
});

export const turnCss = (turn: Turn) =>
  isTurned(turn)
    ? `rotate(${turn.angle}deg)${turn.flipped ? " scaleX(-1)" : ""}`
    : undefined;

/** The rotation that makes something read upright on screen under this turn. */
export const uprightAngle = (turn: Turn) =>
  turn.flipped ? turn.angle : wrap(-turn.angle);

export function rotateAbout(
  point: Point,
  degrees: number,
  about: Point,
): Point {
  const at = spin(point.x - about.x, point.y - about.y, degrees);
  return { x: about.x + at.x, y: about.y + at.y };
}

export const centerOf = (r: Rect): Point => ({
  x: r.x + r.width / 2,
  y: r.y + r.height / 2,
});

/** The same rect with its middle turned about a point. */
export function orbit(r: Rect, degrees: number, about: Point): Rect {
  const c = rotateAbout(centerOf(r), degrees, about);
  return { ...r, x: c.x - r.width / 2, y: c.y - r.height / 2 };
}

function spin(x: number, y: number, degrees: number): Point {
  const r = (degrees * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** A movement on screen as a movement in canvas pixels. */
export function unturnVector(turn: Turn, x: number, y: number): Point {
  if (!isTurned(turn)) return { x, y };
  const back = spin(x, y, -turn.angle);
  return turn.flipped ? { x: -back.x, y: back.y } : back;
}

/** Where a canvas pixel shows on screen. */
export function turnPoint(turn: Turn, size: Size, point: Point): Point {
  if (!isTurned(turn)) return point;
  const cx = size.width / 2;
  const cy = size.height / 2;
  const x = (point.x - cx) * (turn.flipped ? -1 : 1);
  const at = spin(x, point.y - cy, turn.angle);
  return { x: cx + at.x, y: cy + at.y };
}

/** The canvas pixel that shows at this screen position. */
export function unturnPoint(turn: Turn, size: Size, point: Point): Point {
  if (!isTurned(turn)) return point;
  const cx = size.width / 2;
  const cy = size.height / 2;
  const at = unturnVector(turn, point.x - cx, point.y - cy);
  return { x: cx + at.x, y: cy + at.y };
}

/** The camera that keeps what is under `pivot` (on screen) in place as the turn changes. */
export function keepPivot(
  camera: Camera,
  size: Size,
  pivot: Point,
  from: Turn,
  to: Turn,
): Camera {
  const before = unturnPoint(from, size, pivot);
  const after = unturnPoint(to, size, pivot);
  return {
    ...camera,
    x: camera.x + after.x - before.x,
    y: camera.y + after.y - before.y,
  };
}

/** The canvas pixels that can show: a box around the turned viewport. */
export function visibleArea(turn: Turn, size: Size): Rect {
  const r = (turn.angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(r));
  const sin = Math.abs(Math.sin(r));
  // Rounded, so a right angle does not leave a sliver from floating point
  const width = Math.round(size.width * cos + size.height * sin);
  const height = Math.round(size.width * sin + size.height * cos);
  return {
    x: (size.width - width) / 2,
    y: (size.height - height) / 2,
    width,
    height,
  };
}

/** How much to scale a fit of `rect` so that it still fits once turned. */
export function turnedFit(turn: Turn, rect: Rect, size: Size): number {
  const r = (turn.angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(r));
  const sin = Math.abs(Math.sin(r));
  const plain = Math.min(size.width / rect.width, size.height / rect.height);
  const turned = Math.min(
    size.width / (rect.width * cos + rect.height * sin),
    size.height / (rect.width * sin + rect.height * cos),
  );
  return turned / plain;
}
