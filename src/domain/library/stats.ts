import type { Id } from "@/domain/library/library";
export type Described = {
  kind:
    "space" | "image" | "document" | "text" | "drawing" | "shape" | "comment";
  /** The image's asset id, for images. */
  asset?: string;
  /** Size of the stored text, drawing or shape data, in bytes. */
  size?: number;
};

export type Counts = {
  /** Spaces inside, not counting the one the count started from. */
  spaces: number;
  images: number;
  texts: number;
  drawings: number;
  shapes: number;
  /** Size of the original image files, each file counted once. */
  bytes: number;
  /** Size of the stored text and drawing data. */
  textBytes: number;
  drawingBytes: number;
  shapeBytes: number;
};

/**
 * Counts what is inside a space, however deep. An object counts once however many times it
 * is linked, and loops are safe. Works on plain callbacks so it knows nothing about the library.
 */
export function tally(
  root: Id,
  childrenOf: (space: Id) => Id[],
  describe: (object: Id) => Described | null,
  sizes: Record<string, number>,
): Counts {
  const counts: Counts = {
    spaces: 0,
    images: 0,
    texts: 0,
    drawings: 0,
    shapes: 0,
    bytes: 0,
    textBytes: 0,
    drawingBytes: 0,
    shapeBytes: 0,
  };
  const seen = new Set<Id>([root]);
  const files = new Set<string>();
  const queue = [root];
  while (queue.length > 0) {
    const space = queue.pop() as Id;
    for (const object of childrenOf(space)) {
      if (seen.has(object)) continue;
      seen.add(object);
      const info = describe(object);
      if (!info) continue;
      if (info.kind === "space") {
        counts.spaces++;
        queue.push(object);
      } else if (info.kind === "image" || info.kind === "document") {
        counts.images++;
        if (info.asset && !files.has(info.asset)) {
          files.add(info.asset);
          counts.bytes += sizes[info.asset] ?? 0;
        }
      } else if (info.kind === "text") {
        counts.texts++;
        counts.textBytes += info.size ?? 0;
      } else if (info.kind === "shape") {
        counts.shapes++;
        counts.shapeBytes += info.size ?? 0;
      } else if (info.kind === "drawing") {
        counts.drawings++;
        counts.drawingBytes += info.size ?? 0;
      }
    }
  }
  return counts;
}
