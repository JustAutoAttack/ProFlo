import type { Id } from "@/domain/library/library";
import type { DrawingData, TextData } from "./annotations";
import type { ShapeData } from "./shapes";

export type Rect = { x: number; y: number; width: number; height: number };

/** The visible part of an image, as fractions of the whole picture (0 to 1). */
export type Crop = Rect;

/** One pre-sized copy of an image. `width` is in pixels. */
export type ImageVariant = { url: string; width: number };

export type ImageAsset = {
  id: string;
  name: string;
  /** Native size of the original. */
  width: number;
  height: number;
  /** Where the original file is served from. */
  url: string;
  /** PNG and WebP may have transparency, so their smaller copies stay PNG. */
  hasAlpha: boolean;
  /** Live content: the file itself. A copy: where it came from. */
  sourcePath?: string;
  /** Read from the original file. Otherwise a copy kept inside ProFlo. */
  live?: boolean;
  /** A live file that is no longer where it was. */
  missing?: boolean;
};

/**
 * Things that live loose in a space. `home` is the real position on the space's own
 * infinite canvas (any coordinates, negative included). `thumb` is the slot the item takes
 * in the space's packed thumbnail, in thumbnail coordinates (0,0 to thumbSize).
 */
export type ImageItem = {
  kind: "image" | "document";
  id: string;
  assetId: string;
  title: string;
  /** Degrees clockwise around the center. */
  rotation?: number;
  crop?: Crop | null;
  home: Rect;
  thumb: Rect;
  group?: Id | null;
};
export type ChildSpaceItem = {
  kind: "space";
  id: string;
  spaceId: string;
  /** Degrees clockwise around the center. */
  rotation?: number;
  home: Rect;
  thumb: Rect;
  group?: Id | null;
};
export type TextItem = {
  kind: "text";
  id: string;
  objectId: Id;
  text: TextData;
  rotation?: number;
  home: Rect;
  thumb: Rect;
  group?: Id | null;
};
export type DrawingItem = {
  kind: "drawing";
  id: string;
  objectId: Id;
  drawing: DrawingData;
  rotation?: number;
  home: Rect;
  thumb: Rect;
  group?: Id | null;
};
export type ShapeItem = {
  kind: "shape";
  id: string;
  objectId: Id;
  shape: ShapeData;
  rotation?: number;
  home: Rect;
  thumb: Rect;
  group?: Id | null;
};
export type SpaceItem =
  ImageItem | ChildSpaceItem | TextItem | DrawingItem | ShapeItem;

export type Space = {
  id: string;
  title: string;
  hue: number;
  /** Chosen canvas color as "#rrggbb". Missing means the default look. */
  background?: string | null;
  /** Chosen frame border color as "#rrggbb". Missing means the default look. */
  border?: string | null;
  /** Chosen grid line color as "#rrggbb". Missing means the default look. */
  grid?: string | null;
  /** Asset shown instead of the generated preview. */
  cover?: string | null;
  /** Images chosen for "Use images". Empty means none; missing means another mode. */
  mosaic?: string[];
  items: SpaceItem[];
  /** Bounding box of the items' real positions. */
  bounds: Rect;
  /** Size of the packed thumbnail layout. */
  thumbSize: { width: number; height: number };
};

export type SpaceStore = {
  rootId: string;
  spaces: Record<string, Space>;
  assets: Record<string, ImageAsset>;
};

export function findChildItem(
  space: Space,
  spaceId: string,
): ChildSpaceItem | undefined {
  for (const item of space.items) {
    if (item.kind === "space" && item.spaceId === spaceId) return item;
  }
  return undefined;
}

export function unionRect(rects: Rect[]): Rect {
  if (rects.length === 0) return { x: 0, y: 0, width: 1000, height: 700 };
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.width));
  const y1 = Math.max(...rects.map((r) => r.y + r.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
