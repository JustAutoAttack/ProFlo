import type { ImageVariant } from "@/domain/canvas/space";

/**
 * Smallest variant that still has at least one image pixel per screen pixel.
 * Past the original's resolution we use the original; it will soften there.
 * `variants` is ascending by width, with the original last.
 */
export function pickVariant(
  variants: ImageVariant[],
  screenWidthCssPx: number,
  pixelRatio: number,
): ImageVariant {
  const needed = screenWidthCssPx * pixelRatio;
  return (
    variants.find((v) => v.width >= needed) ?? variants[variants.length - 1]
  );
}
