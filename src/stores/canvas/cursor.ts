/** Where the pointer is over the canvas, in the current space's coordinates. Not reactive. */
export const cursor: {
  canvas: string | null;
  space: number | null;
  world: { x: number; y: number } | null;
} = { canvas: null, space: null, world: null };
