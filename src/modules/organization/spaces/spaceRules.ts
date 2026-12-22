import {
  appearancesOf,
  type Id,
  type LibraryState,
  type Placement,
} from "@/domain/library/library";

/** True when the selection is already one group: every item shares the same real group. */
export function isOneGroup(groups: (number | null | undefined)[]): boolean {
  return (
    groups.length > 0 &&
    groups[0] != null &&
    groups.every((group) => group === groups[0])
  );
}

/** The frame that shows `space` inside `parent`, if there is one. */
export function frameIn(
  library: LibraryState,
  space: Id,
  parent: Id,
): Placement | undefined {
  return appearancesOf(library, space).find((other) => other.space === parent);
}

/**
 * True when every item sits in the space the canvas is in, and that space has a parent on the
 * path. `path` is the canvas's chain of space ids, outermost first.
 */
export function canRemoveFromSpace(
  library: LibraryState,
  ids: Id[],
  path: Id[],
): boolean {
  if (ids.length === 0 || path.length < 2) return false;
  const here = path[path.length - 1];
  const parent = path[path.length - 2];
  if (!ids.every((id) => library.placements[id]?.space === here)) return false;
  return frameIn(library, here, parent) !== undefined;
}
