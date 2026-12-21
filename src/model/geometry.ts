export type Point = { x: number; y: number };

/** screen = world * zoom + (x, y) */
export type Camera = { x: number; y: number; zoom: number };
