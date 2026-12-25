import type { Rect, SpaceItem } from "@/domain/canvas/space";
import { packThumbnail } from "./thumbnailLayout";

/**
 * How a space's thumbnail is made.
 * - arrange: every item packed snug.
 * - images: chosen library images as a mosaic. None chosen means a blank thumbnail.
 * - preserve: the space's own layout, as it is.
 */
export const THUMB_LAYOUTS = ["preserve", "arrange", "images"] as const;
export type ThumbLayoutChoice = (typeof THUMB_LAYOUTS)[number];

/** What a space stores. "auto" means it has no choice of its own and follows Settings. */
export type ThumbMode = "auto" | ThumbLayoutChoice;

/** A mode and the asset ids chosen for "images". The two change together. */
export type ThumbSetting = { mode: ThumbMode; items: string[] };

let fallback: ThumbLayoutChoice = "preserve";

/** Sets the layout for spaces with no choice of their own. True if it changed. */
export function setDefaultThumbnail(next: ThumbLayoutChoice): boolean {
  if (next === fallback) return false;
  fallback = next;
  return true;
}

export function parseThumbMode(value: unknown): ThumbMode {
  return THUMB_LAYOUTS.includes(value as ThumbLayoutChoice)
    ? (value as ThumbLayoutChoice)
    : "auto";
}

export function resolveThumbMode(value: unknown): ThumbLayoutChoice {
  const mode = parseThumbMode(value);
  return mode === "auto" ? fallback : mode;
}

export type ThumbSource = Pick<SpaceItem, "kind" | "id" | "home">;
export type ThumbLayout = { rects: Rect[]; width: number; height: number };

/** Items within this vertical distance count as one row when ordering a thumbnail. */
const ROW_BAND = 700;

/** Packs the items at `indexes`, ordered roughly as they are laid out for real. */
function packSome(items: ThumbSource[], indexes: number[]): ThumbLayout {
  const order = indexes
    .map((i) => ({
      i,
      cx: items[i].home.x + items[i].home.width / 2,
      cy: items[i].home.y + items[i].home.height / 2,
    }))
    .sort(
      (a, b) =>
        Math.round(a.cy / ROW_BAND) - Math.round(b.cy / ROW_BAND) ||
        a.cx - b.cx,
    );
  const packed = packThumbnail(
    order.map(({ i }) => items[i].home.width / items[i].home.height),
  );
  const rects: Rect[] = new Array(items.length);
  order.forEach(({ i }, k) => {
    rects[i] = packed.rects[k];
  });
  return { rects, width: packed.width, height: packed.height };
}

/** A block of pictures as close to square as the rows allow. Nothing is cropped or stretched. */
export function squareMosaic(aspects: number[]): ThumbLayout {
  const squareness = (block: ThumbLayout) =>
    Math.abs(Math.log(block.width / block.height));
  return [0.5, 0.7, 1, 1.4, 2]
    .map((target) => packThumbnail(aspects, 6, 100, target))
    .reduce((best, next) =>
      squareness(next) < squareness(best) ? next : best,
    );
}

/** One thumbnail rect per item, in the order of `items`, and the size of the thumbnail. */
export function layoutThumbnail(
  items: ThumbSource[],
  mode: ThumbLayoutChoice,
): ThumbLayout {
  if (items.length === 0) return { rects: [], width: 1, height: 1 };

  if (mode === "preserve") {
    const x0 = Math.min(...items.map((item) => item.home.x));
    const y0 = Math.min(...items.map((item) => item.home.y));
    const x1 = Math.max(...items.map((item) => item.home.x + item.home.width));
    const y1 = Math.max(...items.map((item) => item.home.y + item.home.height));
    return {
      rects: items.map((item) => ({
        ...item.home,
        x: item.home.x - x0,
        y: item.home.y - y0,
      })),
      width: Math.max(1, x1 - x0),
      height: Math.max(1, y1 - y0),
    };
  }

  const all = items.map((_, i) => i);
  const images = all.filter(
    (i) => items[i].kind === "image" || items[i].kind === "document",
  );
  const indexes = mode === "images" && images.length > 0 ? images : all;
  const layout = packSome(items, indexes);
  if (indexes.length === items.length) return layout;
  // Left out items start as a point in the middle and grow as the frame unfolds
  const hidden: Rect = {
    x: layout.width / 2,
    y: layout.height / 2,
    width: 0.001,
    height: 0.001,
  };
  return { ...layout, rects: all.map((i) => layout.rects[i] ?? hidden) };
}
