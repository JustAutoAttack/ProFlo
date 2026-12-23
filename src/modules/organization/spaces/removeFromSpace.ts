import type { Id, Placement } from "@/domain/library/library";
import { unionRect } from "@/domain/canvas/space";
import { noteNext, useLibraryStore } from "@/stores/library/library";
import {
  byStacking,
  items,
  select,
} from "../../editing/selection/actionHelpers";
import { canRemoveFromSpace, frameIn } from "./spaceRules";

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
