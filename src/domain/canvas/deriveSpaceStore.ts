import { compareIds } from "@/domain/library/library";
import type { Id } from "@/domain/library/library";
import {
  ROOT_ID,
  type LibraryObject,
  type LibraryState,
  type Placement,
} from "@/domain/library/library";
import { parseDrawing, parseText } from "./annotations";
import { parseShape } from "./shapes";
import {
  layoutThumbnail,
  resolveThumbMode,
} from "@/domain/settings/thumbnailMode";
import {
  unionRect,
  type ImageAsset,
  type Rect,
  type Space,
  type SpaceItem,
  type SpaceStore,
} from "./space";

/** Each space gets a slightly different tint, so depth levels stay distinguishable. */
export function hueFor(id: Id): number {
  return (parseInt(id.slice(-8), 16) * 137) % 360;
}

/** Contents bounds, padded so the largest item is at most a third of the space. */
function spaceBounds(items: SpaceItem[], thumbWidth = 1): Rect {
  const rect = unionRect(items.map((item) => item.home));

  if (items.length === 0) return rect;

  const maxItemWidth = Math.max(...items.map((item) => item.home.width));
  const maxItemHeight = Math.max(...items.map((item) => item.home.height));

  const width = Math.max(rect.width, maxItemWidth * 3, thumbWidth + 1);

  const height = Math.max(rect.height, maxItemHeight * 3);

  return {
    x: rect.x + rect.width / 2 - width / 2,
    y: rect.y + rect.height / 2 - height / 2,
    width,
    height,
  };
}

/*
 * applyEdits keeps the identity of everything it did not change. These caches carry that
 * through, so an edit only rebuilds the items and spaces it touched.
 */
const itemCache = new WeakMap<
  Placement,
  { target: LibraryObject; assets: Record<string, ImageAsset>; item: SpaceItem }
>();

const spaceCache = new WeakMap<
  LibraryObject,
  { sources: unknown[]; space: Space }
>();

function deriveSpace(
  object: LibraryObject,
  placements: Placement[],
  library: LibraryState,
  assets: Record<string, ImageAsset>,
): Space {
  const items: SpaceItem[] = [];

  for (const placement of placements) {
    const target = library.objects[placement.object];
    if (!target) continue;

    const known = itemCache.get(placement);
    if (known && known.target === target && known.assets === assets) {
      items.push(known.item);
      continue;
    }
    const before = items.length;

    const thumb = { x: 0, y: 0, width: 1, height: 1 };
    const group = placement.group ?? null;

    if (target.kind === "space") {
      items.push({
        kind: "space",
        id: String(placement.id),
        spaceId: String(target.id),
        rotation: placement.rotation ?? 0,
        home: placement.rect,
        thumb,
        group,
      });
    } else if (
      (target.kind === "image" || target.kind === "document") &&
      assets[target.assetId]
    ) {
      // An image whose file is not loaded cannot be drawn, so it is left out for now
      items.push({
        kind: target.kind,
        id: String(placement.id),
        assetId: target.assetId,
        title: target.title,
        rotation: placement.rotation ?? 0,
        crop: placement.crop ?? null,
        home: placement.rect,
        thumb,
        group,
      });
    } else if (target.kind === "text") {
      items.push({
        kind: "text",
        id: String(placement.id),
        objectId: target.id,
        text: parseText(target.data),
        rotation: placement.rotation ?? 0,
        home: placement.rect,
        thumb,
        group,
      });
    } else if (target.kind === "shape") {
      items.push({
        kind: "shape",
        id: String(placement.id),
        objectId: target.id,
        shape: parseShape(target.data),
        rotation: placement.rotation ?? 0,
        home: placement.rect,
        thumb,
        group,
      });
    } else if (target.kind === "drawing") {
      items.push({
        kind: "drawing",
        id: String(placement.id),
        objectId: target.id,
        drawing: parseDrawing(target.data),
        rotation: placement.rotation ?? 0,
        home: placement.rect,
        thumb,
        group,
      });
    }

    if (items.length > before) {
      itemCache.set(placement, { target, assets, item: items[before] });
    }
  }

  // Thumbnail: made the way the space asks (auto-arranged, chosen images, or as laid out)
  const mode =
    object.kind === "space" ? resolveThumbMode(object.thumbMode) : "arrange";

  // Chosen library images replace the generated preview
  // An empty list means "Use images" with none chosen; undefined means another mode
  const mosaic =
    object.kind === "space" && mode === "images"
      ? (object.thumbItems ?? []).filter((id) => assets[id])
      : undefined;

  // Behind chosen images, the contents unfold from their real layout
  const packed = layoutThumbnail(items, mosaic ? "preserve" : mode);

  items.forEach((item, i) => {
    item.thumb = packed.rects[i];
  });

  // Colors are only present when chosen, so an unstyled space looks exactly as before
  const colors =
    object.kind === "space"
      ? {
          ...(object.background ? { background: object.background } : {}),
          ...(object.border ? { border: object.border } : {}),
          ...(object.grid ? { grid: object.grid } : {}),
          ...(object.cover ? { cover: object.cover } : {}),
          ...(mosaic ? { mosaic } : {}),
        }
      : {};

  const bounds = spaceBounds(items, packed.width);

  return {
    id: String(object.id),
    title: object.title,
    hue: hueFor(object.id),
    ...colors,
    items,
    bounds,
    thumbSize: {
      width: packed.width,
      height: packed.height,
    },
  };
}

/**
 * Builds what the renderer draws from the library: one Space per space object, with its
 * placements as items. A space can appear in several places, and can even contain itself
 * through a link, so each appearance is its own item. The hidden Trash space is left out:
 * nothing shows it.
 */
export function deriveSpaceStore(
  library: LibraryState,
  assets: Record<string, ImageAsset>,
  rootId = ROOT_ID,
): SpaceStore {
  if (!library.objects[rootId])
    throw new Error("The library has no root space");

  const bySpace = new Map<Id, Placement[]>();

  for (const placement of Object.values(library.placements)) {
    const list = bySpace.get(placement.space);
    if (list) list.push(placement);
    else bySpace.set(placement.space, [placement]);
  }

  for (const list of bySpace.values()) {
    list.sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || compareIds(a.id, b.id),
    );
  }

  const spaces: Record<string, Space> = {};

  for (const object of Object.values(library.objects)) {
    if (object.kind !== "space" || object.trash) continue;

    const placements = bySpace.get(object.id) ?? [];

    // Everything a space is built from. All the same means the same space, and no new layout.
    const sources: unknown[] = [assets];
    for (const placement of placements) {
      sources.push(placement, library.objects[placement.object]);
    }

    let cached = spaceCache.get(object);
    if (
      !cached ||
      cached.sources.length !== sources.length ||
      !cached.sources.every((source, i) => source === sources[i])
    ) {
      cached = {
        sources,
        space: deriveSpace(object, placements, library, assets),
      };
      spaceCache.set(object, cached);
    }
    spaces[String(object.id)] = cached.space;
  }

  return { rootId: String(rootId), spaces, assets };
}
