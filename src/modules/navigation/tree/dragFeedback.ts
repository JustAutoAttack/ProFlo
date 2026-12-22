import type { PointerEvent } from "react";
import { create } from "zustand";
import {
  placementsIn,
  type Id,
  type LibraryState,
} from "@/domain/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";

type TreeDrag = {
  /** True once the pointer has moved far enough to be a drag, not a click. */
  active: boolean;
  placements: Id[];
  objects: Id[];
};

export const useTreeDragStore = create<TreeDrag>()(() => ({
  active: false,
  placements: [],
  objects: [],
}));

const START_DISTANCE = 5;
let stopWatching: (() => void) | null = null;

/** True if `candidate` is `ancestor` itself or somewhere inside it. */
export function holds(
  library: LibraryState,
  ancestor: Id,
  candidate: Id,
): boolean {
  const seen = new Set<Id>();
  const stack = [ancestor];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === candidate) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const placement of placementsIn(library, id)) {
      stack.push(placement.object);
    }
  }
  return false;
}

/**
 * Watches a press on a tree row so rows can show what is dragged and where it can drop.
 * It moves nothing: the tree's own drag handling does that.
 */
export function beginDragWatch(
  event: PointerEvent,
  placementId: Id,
  library: LibraryState,
) {
  if (event.button !== 0) return;
  stopWatching?.();

  const selected = useSelectionStore.getState().selected.map(Number);
  const placements = selected.includes(placementId) ? selected : [placementId];
  const objects = placements
    .map((id) => library.placements[id]?.object)
    .filter((id): id is Id => id !== undefined);
  const startX = event.clientX;
  const startY = event.clientY;

  function onMove(move: globalThis.PointerEvent) {
    if (useTreeDragStore.getState().active) return;
    const distance = Math.hypot(move.clientX - startX, move.clientY - startY);
    if (distance < START_DISTANCE) return;
    useTreeDragStore.setState({ active: true, placements, objects });
    document.body.style.cursor = "grabbing";
  }

  function end() {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    document.body.style.cursor = "";
    useTreeDragStore.setState({ active: false, placements: [], objects: [] });
    stopWatching = null;
  }

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  stopWatching = end;
}
