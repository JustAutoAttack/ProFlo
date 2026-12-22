import {
  ROOT_ID,
  type LibraryObject,
  type LibraryState,
  type Placement,
} from "@/domain/library/library";
import { parseDrawing, parseText } from "./annotations";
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
export function hueFor(id: number): number {
  return (id * 137) % 360;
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
    } else if (target.kind === "image" && assets[target.assetId]) {
      // An image whose file is not loaded cannot be drawn, so it is left out for now
      items.push({
        kind: "image",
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
  }

  // Thumbnail: made the way the space asks (auto-arranged, chosen images, or as laid out)
  const mode =
    object.kind === "space" ? resolveThumbMode(object.thumbMode) : "arrange";

  // Chosen library images replace the generated preview
  const mosaic =
    object.kind === "space" && mode === "images"
      ? (object.thumbItems ?? []).filter((id) => assets[id])
      : [];

  const packed = layoutThumbnail(items, mosaic.length > 0 ? "preserve" : mode);

  items.forEach((item, i) => {
    item.thumb = packed.rects[i];
  });

  // Colors are only present when chosen, so an unstyled space looks exactly as before
  const colors =
    object.kind === "space"
      ? {
          ...(object.background ? { background: object.background } : {}),
          ...(object.border ? { border: object.border } : {}),
          ...(object.cover ? { cover: object.cover } : {}),
          ...(mosaic.length > 0 ? { mosaic } : {}),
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

  const bySpace = new Map<number, Placement[]>();

  for (const placement of Object.values(library.placements)) {
    const list = bySpace.get(placement.space);
    if (list) list.push(placement);
    else bySpace.set(placement.space, [placement]);
  }

  for (const list of bySpace.values()) {
    list.sort((a, b) => (a.order || a.id) - (b.order || b.id) || a.id - b.id);
  }

  const spaces: Record<string, Space> = {};

  for (const object of Object.values(library.objects)) {
    if (object.kind !== "space" || object.trash) continue;

    spaces[String(object.id)] = deriveSpace(
      object,
      bySpace.get(object.id) ?? [],
      library,
      assets,
    );
  }

  return { rootId: String(rootId), spaces, assets };
}
