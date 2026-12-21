import type { Id, Placement } from "@/model/library";
import { autoLayout, type LayoutMode } from "@/model/autoLayout";
import { unionRect } from "@/model/space";
import { noteNext, useLibraryStore } from "@/stores/library";
import { useSelectionStore } from "@/stores/selection";
import {
  byStacking,
  items,
  select,
  selectedPlacements,
} from "../../editing/selection/actionHelpers";
import { canRemoveFromSpace, frameIn } from "./spaceRules";

const MIN_ITEM_SIZE = 20;

/** Arranges the selected items in the current space. One undo step. */
export function arrangeSelection(mode: LayoutMode) {
  const here = useSelectionStore.getState().space;
  const chosen = selectedPlacements().filter((item) => item.space === here);
  const changes = autoLayout(chosen, mode);
  if (changes.length === 0) return;
  const store = useLibraryStore.getState();
  if (mode === "stack") void store.stack(changes);
  else void store.setRects(changes);
}

/**
 * Moves the items out of the space you are in, into its parent, where the space's frame is,
 * keeping their sizes and arrangement. One undo step.
 */
export async function removeFromSpace(ids: Id[], path: Id[]) {
  const store = useLibraryStore.getState();
  const { library } = store;
  if (!canRemoveFromSpace(library, ids, path)) return;
  const here = path[path.length - 1];
  const parent = path[path.length - 2];
  const frame = frameIn(library, here, parent);
  if (!frame) return;
  const chosen = byStacking(
    ids
      .map((id) => library.placements[id])
      .filter((placement): placement is Placement => Boolean(placement)),
  );
  const box = unionRect(chosen.map((placement) => placement.rect));
  noteNext(`Moved ${items(chosen.length)} out of the space`);
  await store.moveItems(
    chosen.map((placement) => ({
      placement: placement.id,
      space: parent,
      rect: {
        ...placement.rect,
        x: frame.rect.x + placement.rect.x - box.x,
        y: frame.rect.y + placement.rect.y - box.y,
      },
    })),
  );
  if (!useLibraryStore.getState().error) select([]);
}

/** Turns every selected item by `delta` degrees about its own center. */
export async function rotateSelection(delta: number) {
  const store = useLibraryStore.getState();
  for (const placement of selectedPlacements()) {
    const next = ((((placement.rotation ?? 0) + delta) % 360) + 360) % 360;
    await store.setRotation(placement.id, next);
  }
}

/**
 * Scales the selection by `factor`. One item scales about its own center. Several scale about
 * the middle of the whole selection, so their arrangement scales with them. One undo step.
 */
export async function scaleSelection(factor: number) {
  const chosen = selectedPlacements();
  if (chosen.length === 0) return;
  const rects = chosen.map((placement) => placement.rect);
  if (rects.some((r) => Math.min(r.width, r.height) * factor < MIN_ITEM_SIZE)) {
    return;
  }
  const box = unionRect(rects);
  const boxCenter = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const single = chosen.length === 1;
  const changes = chosen.map((placement) => {
    const r = placement.rect;
    const own = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    const c = single ? own : boxCenter;
    const center = {
      x: c.x + (own.x - c.x) * factor,
      y: c.y + (own.y - c.y) * factor,
    };
    const width = r.width * factor;
    const height = r.height * factor;
    return {
      placement: placement.id,
      rect: {
        x: center.x - width / 2,
        y: center.y - height / 2,
        width,
        height,
      },
    };
  });
  await useLibraryStore.getState().setRects(changes);
}
