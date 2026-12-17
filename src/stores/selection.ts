import { create } from "zustand";

type SelectionStore = {
  /** Placement ids (as strings, like canvas item ids). */
  selected: string[];
  /** The space object the canvas is currently inside. */
  space: number;
  setSelected: (selected: string[]) => void;
  /** Changing space clears the selection, unless `keep` is set (carrying a selection into a space). */
  setSpace: (space: number, keep?: boolean) => void;
};

export const useSelectionStore = create<SelectionStore>()((set) => ({
  selected: [],
  space: 1,
  setSelected: (selected) => set({ selected }),
  setSpace: (space, keep = false) =>
    set((state) =>
      state.space === space
        ? state
        : { space, selected: keep ? state.selected : [] },
    ),
}));
