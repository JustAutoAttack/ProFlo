export type Point = { x: number; y: number };

/** screen = world * zoom + (x, y) */
export type Camera = { x: number; y: number; zoom: number };

/** How the view is turned (degrees, clockwise) and mirrored. */
export type Turn = { angle: number; flipped: boolean };

export const NO_TURN: Turn = { angle: 0, flipped: false };
