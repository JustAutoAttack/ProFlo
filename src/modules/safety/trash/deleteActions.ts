import { placementsIn, type Id, type LibraryState } from "@/model/library";
import { useConfirmStore } from "@/stores/confirm";
import { noteNext, useLibraryStore } from "@/stores/library";
import { useSelectionStore } from "@/stores/selection";
import { useSettingsStore } from "@/stores/settings";
import { items } from "../../editing/selection/actionHelpers";

/** Everything inside a space, including what is inside its nested spaces. */
export function countContents(library: LibraryState, space: Id): number {
  const seen = new Set<Id>();
  function walk(id: Id): number {
    if (seen.has(id)) return 0;
    seen.add(id);
    let count = 0;
    for (const placement of placementsIn(library, id)) {
      count += 1;
      if (library.objects[placement.object]?.kind === "space") {
        count += walk(placement.object);
      }
    }
    return count;
  }
  return walk(space);
}

async function deleteNow(ids: Id[]) {
  noteNext(`Deleted ${items(ids.length)}`);
  await useLibraryStore.getState().deleteItems(ids);
  const gone = new Set(ids.map(String));
  const selection = useSelectionStore.getState();
  selection.setSelected(selection.selected.filter((id) => !gone.has(id)));
}

/**
 * Deletes placements. Deleting a space that holds things asks first, because everything
 * inside goes with it. Anything else is deleted at once. Undo brings it all back.
 */
export function requestDelete(ids: Id[]) {
  const { library } = useLibraryStore.getState();
  const placements = [...new Set(ids)]
    .map((id) => library.placements[id])
    .filter(Boolean);
  if (placements.length === 0) return;
  const chosen = placements.map((placement) => placement.id);

  // Only a space's last appearance takes its contents with it
  const risky = placements.flatMap((placement) => {
    const object = library.objects[placement.object];
    if (object?.kind !== "space") return [];
    const appearances = Object.values(library.placements).filter(
      (other) => other.object === object.id,
    );
    if (appearances.length > 1) return [];
    const count = countContents(library, object.id);
    return count > 0 ? [{ title: object.title, count }] : [];
  });

  if (
    risky.length === 0 ||
    !useSettingsStore.getState().settings.confirmDelete
  ) {
    void deleteNow(chosen);
    return;
  }

  const total = risky.reduce((sum, space) => sum + space.count, 0);
  const only = placements.length === 1;
  useConfirmStore.getState().ask({
    title: only
      ? `Delete “${risky[0].title}”?`
      : `Delete ${items(placements.length)}?`,
    description: only
      ? `It holds ${items(total)}, including everything in its nested spaces. They go to the Trash with it. You can undo this, or restore it from the Trash.`
      : `${risky.length === 1 ? "One of them is a space" : `${risky.length} of them are spaces`} holding ${items(total)} in all, including nested spaces. They go to the Trash with it. You can undo this, or restore it from the Trash.`,
    confirmLabel: only ? "Delete" : `Delete ${items(placements.length)}`,
    destructive: true,
    onConfirm: () => void deleteNow(chosen),
  });
}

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
