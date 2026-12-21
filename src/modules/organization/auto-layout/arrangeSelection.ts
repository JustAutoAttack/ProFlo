import { autoLayout, type LayoutMode } from "@/model/autoLayout";
import { useLibraryStore } from "@/stores/library";
import { useSelectionStore } from "@/stores/selection";
import { selectedPlacements } from "../../editing/selection/actionHelpers";

/** Arranges the selected items in the current space. One undo step. */
export function arrangeSelection(mode: LayoutMode) {
  const here = useSelectionStore.getState().space;
  const chosen = selectedPlacements().filter((item) => item.space === here);
  const changes = autoLayout(chosen, mode);
  if (changes.length === 0) return;
  const store = useLibraryStore.getState();
  if (mode === "stack") void store.stack(changes);
  else void store.setRects(changes);
}
