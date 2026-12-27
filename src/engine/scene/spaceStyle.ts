import { gridOn, textOn } from "@/domain/settings/color";
import type { Space } from "@/domain/canvas/space";
import { GRID_LEVEL_DEFAULT } from "@/domain/settings/settings";
import { useLookStore } from "@/stores/settings/look";

/** Grid cell on a space's canvas, in its own units. */
export const GRID_CELL = 200;
/** Makes every level denser: cells are this many times smaller than the base ramp. */
export const GRID_DENSITY = 1.5;
/** Hide the grid when its cells get too small to read. Follows the density so level 10 stays visible. */
export const MIN_GRID_PX = 14 / GRID_DENSITY;
/**
 * Multiplies the grid cell for a level from 1 to 10. Level 5 is 1. Below it the cells grow
 * fast (level 1 is 16 times bigger, nearly no lines); above it they shrink, to about a
 * fourteenth at level 10.
 */
export function gridScale(level: number): number {
  const step = GRID_LEVEL_DEFAULT - level;
  return 2 ** (step > 0 ? step : step * 0.75) / GRID_DENSITY;
}

/**
 * The closest the lines may get on screen at a level before the grid thins out. Each level
 * below the standard doubles it, so a sparse grid stays sparse however far you zoom out.
 */
export function minGridPx(level: number): number {
  return MIN_GRID_PX * 2 ** Math.max(0, GRID_LEVEL_DEFAULT - level);
}

/**
 * The color a space's canvas really has: its own if it chose one (unless Plain colors is on),
 * otherwise the default from Settings, otherwise null for the built-in tint.
 */
function chosenBackground(space: Space): string | null {
  const look = useLookStore.getState();
  return (look.plain ? null : space.background) ?? look.spaceBackground;
}

/** A chosen color wins. Without one, each space keeps its quiet tint. */
export function canvasColor(space: Space): string {
  return chosenBackground(space) ?? `hsl(${space.hue} 6% 94%)`;
}

/**
 * A space's own grid color (unless Plain colors is on), otherwise the default from Settings,
 * otherwise one that stays quiet on its canvas.
 */
export function gridColor(space: Space): string {
  const look = useLookStore.getState();
  const chosen = (look.plain ? null : space.grid) ?? look.gridColor;
  if (chosen) return chosen;
  const background = chosenBackground(space);
  return background ? gridOn(background) : `hsl(${space.hue} 5% 86%)`;
}

export function frameBorderColor(space: Space): string {
  const look = useLookStore.getState();
  return (
    (look.plain ? null : space.border) ??
    look.spaceBorder ??
    `hsl(${space.hue} 6% 72%)`
  );
}

export function titleColor(space: Space): string {
  const background = chosenBackground(space);
  return background ? textOn(background) : `hsl(${space.hue} 8% 30%)`;
}

/**
 * A grid cell's on-screen size that is never too small to read. When the real cell would be
 * under MIN_GRID_PX the cell doubles until it is not, so the grid thins out instead of vanishing.
 * Doubling keeps every kept line on a line of the finer grid. Returns 0 for a size that is not usable.
 */
export function fitGridCell(cellPx: number): number {
  if (!(cellPx > 0) || !Number.isFinite(cellPx)) return 0;
  if (cellPx >= MIN_GRID_PX) return cellPx;
  return cellPx * 2 ** Math.ceil(Math.log2(MIN_GRID_PX / cellPx));
}

export function gridImage(color: string, line: number): string {
  return `linear-gradient(${color} ${line}px, transparent ${line}px), linear-gradient(90deg, ${color} ${line}px, transparent ${line}px)`;
}
