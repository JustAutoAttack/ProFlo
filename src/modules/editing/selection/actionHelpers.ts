import { compareIds } from "@/domain/library/library";
import type { Id, Placement } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";

export type Point = { x: number; y: number };

export const items = (count: number) =>
  `${count} item${count === 1 ? "" : "s"}`;

/** Placements in drawing order, bottom first, so copies keep their stacking. */
export function byStacking(placements: Placement[]): Placement[] {
  const stack = (placement: Placement) => placement.order ?? 0;
  return [...placements].sort(
    (a, b) => stack(a) - stack(b) || compareIds(a.id, b.id),
  );
}

export function selectedPlacements(): Placement[] {
  const { library } = useLibraryStore.getState();
  return byStacking(
    useSelectionStore
      .getState()
      .selected.map((id) => library.placements[id])
      .filter((placement): placement is Placement => Boolean(placement)),
  );
}

export function select(ids: Id[]) {
  useSelectionStore.getState().setSelected(ids.map(String));
}
