import { useCallback, useEffect, useRef } from "react";
import { useSelectionStore } from "@/stores/canvas/selection";

/** The selection, with a ref that event handlers can read without waiting for a render. */
export function useViewportSelection() {
  const selected = useSelectionStore((state) => state.selected);
  const selectedRef = useRef<string[]>(selected);

  const select = useCallback((ids: string[]) => {
    selectedRef.current = ids;
    useSelectionStore.getState().setSelected(ids);
  }, []);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  return { selected, selectedRef, select };
}
