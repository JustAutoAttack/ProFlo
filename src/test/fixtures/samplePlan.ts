import type { NewNode } from "@/domain/library/library";
import type { ImageAsset, Rect } from "@/domain/canvas/space";

const NAMES = [
  "Campaign",
  "References",
  "Sketches",
  "Moodboard",
  "Palette",
  "Layouts",
  "Notes",
  "Archive",
  "Studies",
  "Details",
];

/** Frame shapes for child spaces (width / height). */
const FRAME_ASPECTS = [1.5, 1.33, 1, 1.78, 0.8];
/** How spread out each space's contents are, so some are tight and some are far apart. */
const EXTENTS = [1800, 3400, 5600];
const GAP = 120;

/**
 * One entry per child space. Each caps how many levels that child may nest below it:
 * the first child follows the deepest chain, the rest stop sooner.
 */
const CHILD_CAPS = [Infinity, 2, 1];
/** Images in a space that has children, and in a space that has none. */
const IMAGES_PER_SPACE = 3;
const IMAGES_PER_LEAF = 4;

export type SampleOptions = {
  /** Levels below the root along the deepest chain. */
  depth: number;
  /** Extra images placed straight in the root, for the "500 objects in one space" test. */
  rootExtraImages: number;
};

export const DEFAULT_SAMPLE: SampleOptions = { depth: 12, rootExtraImages: 0 };

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function overlaps(a: Rect, b: Rect, margin: number) {
  return !(
    a.x + a.width + margin <= b.x ||
    b.x + b.width + margin <= a.x ||
    a.y + a.height + margin <= b.y ||
    b.y + b.height + margin <= a.y
  );
}

/** Scatters rects of the given sizes around the origin without overlaps. Coordinates go negative. */
function scatter(
  sizes: { w: number; h: number }[],
  extent: number,
  rng: () => number,
): Rect[] {
  const placed: Rect[] = [];
  let half = extent / 2;
  for (const { w, h } of sizes) {
    let rect: Rect | null = null;
    let tries = 0;
    while (!rect) {
      const candidate = {
        x: (rng() * 2 - 1) * half - w / 2,
        y: (rng() * 2 - 1) * half * 0.7 - h / 2,
        width: w,
        height: h,
      };
      if (placed.every((p) => !overlaps(p, candidate, GAP))) rect = candidate;
      if (++tries % 60 === 0) half *= 1.2;
    }
    placed.push(rect);
  }
  return placed;
}

type Spec = { w: number; h: number; build: (rect: Rect) => NewNode };

/** The contents of the global space: a tree of spaces and images, the same every time. */
export function buildSamplePlan(
  assets: ImageAsset[],
  options: Partial<SampleOptions> = {},
): NewNode[] {
  const { depth: maxDepth, rootExtraImages } = {
    ...DEFAULT_SAMPLE,
    ...options,
  };
  let counter = 0;
  let imageCounter = 0;

  /** What lives inside one space. `depth` is that space's level (the root is 0). */
  function contents(depth: number, below: number): NewNode[] {
    counter++;
    const rng = mulberry32(counter * 7919 + 13);
    const extent = EXTENTS[counter % EXTENTS.length];

    // Images come first so the root gets the first ones
    const specs: Spec[] = [];
    if (assets.length > 0) {
      const imageCount =
        (below > 0 ? IMAGES_PER_SPACE : IMAGES_PER_LEAF) +
        (depth === 0 ? rootExtraImages : 0);
      for (let k = 0; k < imageCount; k++) {
        const asset = assets[imageCounter++ % assets.length];
        const aspect = asset.width / asset.height;
        let w = 450 + rng() * 450;
        if (w / aspect > 1000) w = 1000 * aspect;
        specs.push({
          w,
          h: w / aspect,
          build: (rect): NewNode => ({
            title: asset.name,
            kind: "image",
            assetId: asset.id,
            rect,
          }),
        });
      }
    }
    if (below > 0) {
      for (let i = 0; i < CHILD_CAPS.length; i++) {
        const childBelow = Math.min(below - 1, CHILD_CAPS[i]);
        const aspect = FRAME_ASPECTS[(counter + i) % FRAME_ASPECTS.length];
        const w = 650 + rng() * 350;
        specs.push({
          w,
          h: w / aspect,
          build: (rect): NewNode => {
            const name = NAMES[(counter + i) % NAMES.length];
            return {
              title: `${name} · ${depth + 1}`,
              kind: "space",
              rect,
              children: contents(depth + 1, childBelow),
            };
          },
        });
      }
    }

    const homes = scatter(
      specs.map(({ w, h }) => ({ w, h })),
      extent,
      rng,
    );
    return specs.map((spec, i) => spec.build(homes[i]));
  }

  return contents(0, maxDepth);
}
