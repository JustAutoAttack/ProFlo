import type { Id } from "@/domain/library/library";
import { frameBounds } from "@/engine/geometry/items";
import { currentSpace, validPath } from "@/engine/camera/nav";
import type { Size } from "@/engine/camera/rebase";
import { zoomFloorFor } from "@/engine/camera/zoomLimits";
import { isLinkPlacement } from "@/domain/library/library";
import {
  unionRect,
  type Rect,
  type SpaceItem,
  type SpaceStore,
} from "@/domain/canvas/space";
import type { useLibraryStore } from "@/stores/library/library";

type Library = ReturnType<typeof useLibraryStore.getState>["library"];

const linkCache = new WeakMap<Library, Map<Id, boolean>>();

function isLinked(library: Library, id: Id): boolean {
  let known = linkCache.get(library);
  if (!known) linkCache.set(library, (known = new Map()));

  let linked = known.get(id);
  if (linked === undefined) {
    known.set(id, (linked = isLinkPlacement(library, id)));
  }
  return linked;
}

type SpaceDerived = {
  linkedIds: Set<string>;
  groupMembers: Map<Id, string[]>;
};

const derivedCache = new WeakMap<Library, WeakMap<SpaceItem[], SpaceDerived>>();

function deriveFor(library: Library, items: SpaceItem[]): SpaceDerived {
  let byItems = derivedCache.get(library);
  if (!byItems) derivedCache.set(library, (byItems = new WeakMap()));

  const cached = byItems.get(items);
  if (cached) return cached;

  const linkedIds = new Set<string>();
  const groupMembers = new Map<Id, string[]>();

  for (const item of items) {
    if (isLinked(library, item.id)) linkedIds.add(item.id);

    if (item.group != null) {
      const list = groupMembers.get(item.group);
      if (list) list.push(item.id);
      else groupMembers.set(item.group, [item.id]);
    }
  }

  const derived = { linkedIds, groupMembers };
  byItems.set(items, derived);
  return derived;
}

export interface SceneInput {
  store: SpaceStore;
  /** Space ids from the root down to the one being viewed. */
  path: string[];
  size: Size;
  /** Rotation that reads as upright in this view. */
  upright: number;
  library: Library;
  selected: string[];
  linking: boolean;
  drag: Record<string, Rect> | null;
  rotPreview: { id: string; degrees: number } | null;
  editing: { id: string; fresh: boolean } | null;
}

/** Everything the canvas needs to draw one frame, worked out from state. */
export function computeScene(input: SceneInput) {
  const {
    store,
    path: navPath,
    size,
    upright,
    library,
    selected,
    linking,
    drag,
    rotPreview,
    editing,
  } = input;

  const path = validPath(store, navPath);
  const space = currentSpace(store, path);
  const zoomFloor = size.width > 0 ? zoomFloorFor(store, path, size) : 1;

  const rotOf = (item: SpaceItem) =>
    rotPreview?.id === item.id ? rotPreview.degrees : (item.rotation ?? 0);

  const shown =
    rotPreview || editing
      ? {
          ...space,
          items: space.items.map((item) => {
            let next = item;

            if (rotPreview && item.id === rotPreview.id) {
              next = { ...next, rotation: rotPreview.degrees };
            }

            if (editing && item.id === editing.id && next.kind === "text") {
              next = { ...next, text: { ...next.text, text: "" } };
            }

            return next;
          }),
        }
      : space;

  const derived = deriveFor(library, space.items);
  const linked = derived.linkedIds;

  const dragIds = drag && !linking ? Object.keys(drag) : [];
  const moved = dragIds.length > 0 ? new Set(dragIds) : null;
  const chosen = new Set(selected);

  const rects: Rect[] = [];
  // Where the selection is drawn. In a move, link or copy it follows the pointer.
  const selectionRectsByIndex: Rect[] = [];
  const groupRects = new Map<Id, Rect[]>();
  const groupRectIds = new Map<Id, string[]>();
  const selectedItems: SpaceItem[] = [];
  const selectedRects: Rect[] = [];
  const selectionParts: { rect: Rect; rotation: number }[] = [];

  let handleIndex = -1;

  // Build rectangles, group outlines, and selection data in one pass.
  for (let i = 0; i < space.items.length; i++) {
    const item = space.items[i];

    const rect = moved?.has(item.id) && drag ? drag[item.id] : item.home;

    rects.push(rect);

    // Link and copy leave the objects in place, but the selection still follows
    const selectionRect = drag?.[item.id] ?? item.home;
    selectionRectsByIndex.push(selectionRect);

    if (item.group != null && (!moved || moved.has(item.id))) {
      const list = groupRects.get(item.group);
      const ids = groupRectIds.get(item.group);

      if (list) {
        list.push(rect);
        ids!.push(item.id);
      } else {
        groupRects.set(item.group, [rect]);
        groupRectIds.set(item.group, [item.id]);
      }
    }

    if (chosen.has(item.id)) {
      selectedItems.push(item);
      selectedRects.push(selectionRect);
      selectionParts.push({
        rect: selectionRect,
        rotation: rotOf(item),
      });

      if (selectedItems.length === 1) {
        handleIndex = i;
      }
    }
  }

  if (selectedItems.length !== 1) {
    handleIndex = -1;
  }

  const groupBox =
    selectedItems.length > 1 ? frameBounds(selectionParts, upright) : null;

  return {
    groupBox,
    path,
    space,
    zoomFloor,
    rotOf,
    shown,
    linked,
    rects,
    selectionRectsByIndex,
    groupRects,
    groupRectIds,
    selectedItems,
    handleIndex,
    unionRect,
  };
}

export type Scene = ReturnType<typeof computeScene>;
