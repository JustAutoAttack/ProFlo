import { selectionBounds } from "@/engine/geometry/items";
import type { Camera } from "@/engine/camera/camera";
import { currentSpace, validPath, type Nav } from "@/engine/camera/nav";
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

export interface SceneInput {
  store: SpaceStore;
  nav: Nav;
  size: Size;
  library: Library;
  selected: string[];
  /** Alt-drag link in progress: items stay at home. */
  linking: boolean;
  drag: Record<string, Rect> | null;
  rotPreview: { id: string; degrees: number } | null;
  editing: { id: string; fresh: boolean } | null;
}

/** Everything the canvas needs to draw one frame, worked out from state. */
export function computeScene(input: SceneInput) {
  const {
    store,
    nav,
    size,
    library,
    selected,
    linking,
    drag,
    rotPreview,
    editing,
  } = input;

  // Only the current space is drawn: its own loose items and its child frames.
  // Its parent and siblings do not exist from in here.
  const path = validPath(store, nav.path);
  const space = currentSpace(store, path);
  const camera: Camera = nav.camera;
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

  const linked = new Set(
    space.items
      .filter((item) => isLinkPlacement(library, Number(item.id)))
      .map((item) => item.id),
  );

  const rects = space.items.map((item) =>
    linking ? item.home : (drag?.[item.id] ?? item.home),
  );

  const groupRects = new Map<number, Rect[]>();
  space.items.forEach((item, i) => {
    if (item.group == null) return;
    const list = groupRects.get(item.group) ?? [];
    list.push(rects[i]);
    groupRects.set(item.group, list);
  });

  const selectedItems = space.items.filter((item) =>
    selected.includes(item.id),
  );
  const handleIndex =
    selectedItems.length === 1
      ? space.items.findIndex((item) => item.id === selectedItems[0].id)
      : -1;

  const groupBox =
    selectedItems.length > 1
      ? selectionBounds(
          space.items.flatMap((item, i) =>
            selected.includes(item.id)
              ? [{ rect: rects[i], rotation: rotOf(item) }]
              : [],
          ),
        )
      : null;

  return {
    groupBox,
    path,
    space,
    camera,
    zoomFloor,
    rotOf,
    shown,
    linked,
    rects,
    groupRects,
    selectedItems,
    handleIndex,
    /** Used by the group outlines. */
    unionRect,
  };
}

export type Scene = ReturnType<typeof computeScene>;
