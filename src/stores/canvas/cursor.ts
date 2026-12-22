/** Where the pointer is over the canvas, in the current space's coordinates. Not reactive. */
export const cursor: {
  space: number | null;
  world: { x: number; y: number } | null;
} = { space: null, world: null };
