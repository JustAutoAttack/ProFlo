import { ROOT_ID, type Id } from "@/domain/library/library";
import { useMemo } from "react";
import { create } from "zustand";

type SelectionStore = {
  /** Placement ids (as strings, like canvas item ids). */
  selected: string[];
  /** The space object the canvas is currently inside. */
  space: Id;
  setSelected: (selected: string[]) => void;
  /** Changing space clears the selection, unless `keep` is set (carrying a selection into a space). */
  setSpace: (space: Id, keep?: boolean) => void;
};

export const useSelectionStore = create<SelectionStore>()((set) => ({
  selected: [],
  space: ROOT_ID,
  setSelected: (selected) =>
    set((state) =>
      state.selected.length === selected.length &&
      state.selected.every((id, i) => id === selected[i])
        ? state
        : { selected },
    ),
  setSpace: (space, keep = false) =>
    set((state) =>
      state.space === space
        ? state
        : { space, selected: keep ? state.selected : [] },
    ),
}));

/** Memoized Set of the selected ids, for O(1) membership in render paths. */
export function useSelectedIdSet(selected: string[]): Set<string> {
  return useMemo(() => new Set(selected), [selected]);
}
