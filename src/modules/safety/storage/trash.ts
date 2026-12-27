import { tally, type Described } from "@/domain/library/stats";
import {
  placementsIn,
  trashId,
  trashedPlacements,
  type LibraryState,
} from "@/domain/library/library";

export type TrashStats = { items: number; bytes: number };

/** What sits in the Trash: how many items, and the size of the image files they hold. */
export function trashStats(
  library: LibraryState,
  sizes: Record<string, number>,
): TrashStats {
  const root = trashId(library);
  if (root === null) return { items: 0, bytes: 0 };
  const counts = tally(
    root,
    (space) =>
      placementsIn(library, space).map((placement) => placement.object),
    (id): Described | null => {
      const object = library.objects[id];
      if (!object) return null;
      return {
        kind: object.kind,
        asset:
          object.kind === "image" || object.kind === "document"
            ? object.assetId
            : undefined,
        size:
          object.kind === "text" ||
          object.kind === "drawing" ||
          object.kind === "shape"
            ? (object.data?.length ?? 0)
            : undefined,
      };
    },
    sizes,
  );
  return { items: trashedPlacements(library).length, bytes: counts.bytes };
}
