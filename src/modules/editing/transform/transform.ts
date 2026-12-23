import { MIN_SIZE } from "@/engine/geometry/items";
import type { Placement } from "@/domain/library/library";
import type { Rect } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useStepStore } from "@/stores/canvas/steps";

function chosen(): Placement[] {
  const { library } = useLibraryStore.getState();
  return useSelectionStore
    .getState()
    .selected.map((id) => library.placements[Number(id)])
    .filter((placement): placement is Placement => Boolean(placement));
}

/** The smallest the rect can be with its proportions kept, around the same center. */
export function minimumRect(rect: Rect): Rect {
  const scale = MIN_SIZE / Math.min(rect.width, rect.height);
  if (scale >= 1) return rect;
  const width = rect.width * scale;
  const height = rect.height * scale;
  return {
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  };
}

/**
 * Turns the selection one step. With snapping on, each item lands on the next multiple of the
 * step in that direction; otherwise it turns by exactly one step.
 */
export async function stepRotation(direction: 1 | -1) {
  const { rotate, snapRotate } = useStepStore.getState();
  const store = useLibraryStore.getState();
  for (const placement of chosen()) {
    const now = placement.rotation ?? 0;
    const k = now / rotate;
    const eps = 1e-6;
    const next = snapRotate
      ? direction > 0
        ? (Math.floor(k + eps) + 1) * rotate
        : (Math.ceil(k - eps) - 1) * rotate
      : now + direction * rotate;
    await store.setRotation(placement.id, ((next % 360) + 360) % 360);
  }
}

/** Sets the selection back to 0 degrees. */
export async function resetRotation() {
  const store = useLibraryStore.getState();
  for (const placement of chosen()) {
    if ((placement.rotation ?? 0) !== 0)
      await store.setRotation(placement.id, 0);
  }
}

/** Sets the selection back to its minimum size. One undo step. */
export async function resetSize() {
  const changes = chosen()
    .filter((p) => Math.min(p.rect.width, p.rect.height) > MIN_SIZE + 0.01)
    .map((p) => ({ placement: p.id, rect: minimumRect(p.rect) }));
  if (changes.length > 0) await useLibraryStore.getState().setRects(changes);
}
