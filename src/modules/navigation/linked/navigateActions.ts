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
import { pushEvent } from "@/stores/ui/feed";

/** The shortest chain of spaces from `start` to `target`, or null if it cannot be reached. */
function routeTo(library: LibraryState, start: Id, target: Id): Id[] | null {
  const queue: Id[][] = [[start]];
  const seen = new Set<Id>([start]);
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
  // The canvas only accepts paths that begin at its own root, the open project
  const start = useNavigationStore.getState().path[0] ?? ROOT_ID;
  const route = routeTo(library, start, found.space);
  if (!route) {
    pushEvent("That item is not in this project", "info");
    return;
  }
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
