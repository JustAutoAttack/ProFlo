import { placementsIn, type Id } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";

/**
 * Moves everything a space holds out into the space around it, where the space was, and
 * removes the empty space. The contents end up selected. One undo step.
 */
export function moveContentsOut(placement: Id) {
  const { library } = useLibraryStore.getState();
  const frame = library.placements[placement];
  const object = frame && library.objects[frame.object];
  if (!frame || object?.kind !== "space") return;
  const children = placementsIn(library, object.id).map((child) => child.id);
  void (async () => {
    await useLibraryStore.getState().dissolveSpace(placement);
    if (!useLibraryStore.getState().error) {
      useSelectionStore.getState().setSelected(children.map(String));
    }
  })();
}
