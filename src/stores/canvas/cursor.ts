import type { Id } from "@/domain/library/library";
/** Where the pointer is over the canvas, in the current space's coordinates. Not reactive. */
export const cursor: {
  canvas: string | null;
  space: Id | null;
  world: { x: number; y: number } | null;
} = { canvas: null, space: null, world: null };
