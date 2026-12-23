import { unionRect } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";
import { selectedPlacements } from "../../editing/selection/actionHelpers";

const MIN_ITEM_SIZE = 20;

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
