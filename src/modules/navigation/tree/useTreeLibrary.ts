import type { LibraryState } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";

let last: LibraryState | null = null;
let seen: LibraryState | null = null;

/** True when two libraries would draw the same tree. Positions and sizes are ignored. */
function sameTree(a: LibraryState, b: LibraryState): boolean {
  const objects = Object.keys(b.objects);
  const placements = Object.keys(b.placements);
  if (
    objects.length !== Object.keys(a.objects).length ||
    placements.length !== Object.keys(a.placements).length
  ) {
    return false;
  }
  return (
    objects.every((key) => {
      const id = Number(key);
      return a.objects[id] === b.objects[id];
    }) &&
    placements.every((key) => {
      const id = Number(key);
      const was = a.placements[id];
      const now = b.placements[id];
      return (
        was !== undefined &&
        was.object === now.object &&
        was.space === now.space &&
        was.group === now.group &&
        was.order === now.order
      );
    })
  );
}

function treeView(library: LibraryState): LibraryState {
  if (library !== seen) {
    seen = library;
    if (!last || !sameTree(last, library)) last = library;
  }
  return last!;
}

/**
 * The library as the tree needs it. Moving or resizing does not change it, so the tree is
 * not redrawn. Its rects may be out of date: read those from the store.
 */
export function useTreeLibrary(): LibraryState {
  return useLibraryStore((state) => treeView(state.library));
}
