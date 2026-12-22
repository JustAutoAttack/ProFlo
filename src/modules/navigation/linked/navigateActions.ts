import {
  appearancesOf,
  placementsIn,
  ROOT_ID,
  type Id,
  type LibraryState,
} from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useSelectionStore } from "@/stores/canvas/selection";

/** The chain of spaces from Home to `target` by the shortest route, or null if it is in the Trash. */
function routeTo(library: LibraryState, target: Id): Id[] | null {
  const queue: Id[][] = [[ROOT_ID]];
  const seen = new Set<Id>([ROOT_ID]);
  while (queue.length > 0) {
    const route = queue.shift()!;
    const here = route[route.length - 1];
    if (here === target) return route;
    for (const placement of placementsIn(library, here)) {
      const object = library.objects[placement.object];
      if (object?.kind !== "space" || object.trash || seen.has(object.id)) {
        continue;
      }
      seen.add(object.id);
      queue.push([...route, object.id]);
    }
  }
  return null;
}

/** Takes the view to the space an appearance sits in and selects it. */
export function goToPlacement(placement: Id) {
  const { library } = useLibraryStore.getState();
  const found = library.placements[placement];
  if (!found) return;
  const route = routeTo(library, found.space);
  if (!route) return;
  useNavigationStore.getState().goToPath(route);
  // Entering another space clears the selection once the canvas settles, so select after it
  window.setTimeout(
    () => useSelectionStore.getState().setSelected([String(placement)]),
    120,
  );
}

/** For a link: shows where the original is. */
export function goToOriginal(placement: Id) {
  const { library } = useLibraryStore.getState();
  const found = library.placements[placement];
  if (!found) return;
  const original = appearancesOf(library, found.object)[0];
  if (original) goToPlacement(original.id);
}
