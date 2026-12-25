import {
  placementsIn,
  ROOT_ID,
  type Id,
  type LibraryState,
  type PlacementMove,
} from "@/domain/library/library";
import { unionRect, type Rect } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useTreeStore } from "@/modules/navigation/tree/tree";
import { layersIn } from "./layers";

/** True if `candidate` is `ancestor` or sits anywhere inside it. */
export function isInside(
  library: LibraryState,
  ancestor: Id,
  candidate: Id,
): boolean {
  const seen = new Set<Id>();
  const stack = [ancestor];
  while (stack.length > 0) {
    const space = stack.pop()!;
    if (space === candidate) return true;
    if (seen.has(space)) continue;
    seen.add(space);
    for (const placement of placementsIn(library, space)) {
      stack.push(placement.object);
    }
  }
  return false;
}

/**
 * Where placements land when they move to another space: keeping their layout, to the
 * right of what is already there. Those already in the space are left out.
 */
function movesInto(
  library: LibraryState,
  target: Id,
  ids: Id[],
): PlacementMove[] {
  const moving = ids
    .map((id) => library.placements[id])
    .filter((placement) => placement && placement.space !== target);
  if (moving.length === 0) return [];

  const box = unionRect(moving.map((placement) => placement.rect));
  const existing = placementsIn(library, target).filter(
    (placement) => !ids.includes(placement.id),
  );
  const gap = 50;
  const origin =
    existing.length > 0
      ? {
          x:
            Math.max(
              ...existing.map(
                (placement) => placement.rect.x + placement.rect.width,
              ),
            ) + gap,
          y: Math.min(...existing.map((placement) => placement.rect.y)),
        }
      : { x: 0, y: 0 };

  return moving.map((placement) => ({
    placement: placement.id,
    space: target,
    rect: {
      ...placement.rect,
      x: origin.x + placement.rect.x - box.x,
      y: origin.y + placement.rect.y - box.y,
    },
  }));
}

/** Where a dragged row would be dropped. */
export type Drop =
  | { into: Id }
  | { beside: Id; side: "above" | "below" };

/** Carries out a drop from the tree. Rows higher in the tree are drawn on top. */
export function dropRows(library: LibraryState, drop: Drop, ids: Id[]) {
  const row = "beside" in drop ? library.placements[drop.beside] : undefined;
  const space = "into" in drop ? drop.into : row?.space;
  if (space === undefined) return;
  const level = layersIn(library, space).filter(
    (placement) => !ids.includes(placement.id),
  );
  const entering = movesInto(library, space, ids);

  let moves: PlacementMove[];
  let above: Id | null;
  if ("into" in drop) {
    // Arriving items go on top
    moves = entering;
    above = level[0]?.id ?? null;
  } else {
    if (ids.includes(drop.beside)) return;
    moves = ids.flatMap((id) => {
      const placement = library.placements[id];
      if (!placement) return [];
      return (
        entering.find((move) => move.placement === id) ?? {
          placement: id,
          space,
          rect: placement.rect,
        }
      );
    });
    const at = level.findIndex((placement) => placement.id === drop.beside);
    above = drop.side === "above" ? drop.beside : (level[at + 1]?.id ?? null);
  }
  if (moves.length === 0) return;
  void useLibraryStore.getState().reorderItems(moves, above);
}

/** A free spot to the right of what a space already holds. */
export function newSpaceRect(library: LibraryState, space: Id): Rect {
  const existing = placementsIn(library, space);
  const width = 240;
  const height = 168;
  if (existing.length === 0) return { x: 0, y: 0, width, height };
  return {
    x:
      Math.max(
        ...existing.map((placement) => placement.rect.x + placement.rect.width),
      ) + 50,
    y: Math.min(...existing.map((placement) => placement.rect.y)),
    width,
    height,
  };
}

/** Takes you to Home, the root of the library. */
export function goHome(root: Id = ROOT_ID) {
  useNavigationStore.getState().goToPath([root]);
  useSelectionStore.getState().setSelected([]);
}

/**
 * Opens the tree down to the selected items, without closing anything already open.
 * With nothing selected it opens the way to the space you are standing in.
 */
export function expandToSelection() {
  const { library } = useLibraryStore.getState();
  const { selected, space } = useSelectionStore.getState();
  const starts =
    selected.length > 0
      ? selected.flatMap((id) => {
          const placement = library.placements[Number(id)];
          return placement ? [placement.space] : [];
        })
      : [space];

  const open = new Set<Id>();
  const seen = new Set<Id>();
  // A space can appear in several places, so every appearance on the way up is opened
  function climb(target: Id) {
    if (target === ROOT_ID || seen.has(target)) return;
    seen.add(target);
    for (const placement of Object.values(library.placements)) {
      if (placement.object !== target) continue;
      open.add(placement.id);
      climb(placement.space);
    }
  }
  starts.forEach(climb);
  useTreeStore.getState().expand([...open]);

  // Once the rows exist, bring the first selected one into view
  const first = selected[0];
  if (first) {
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document
          .querySelector(`[data-placement="${first}"]`)
          ?.scrollIntoView({ block: "nearest" }),
      ),
    );
  }
}
