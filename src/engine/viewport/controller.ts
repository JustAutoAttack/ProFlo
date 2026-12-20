import type { ChildSpaceItem } from "@/model/space";
import type { useBrushStore } from "@/stores/brush";
import type { useLibraryStore } from "@/stores/library";
import type { CanvasBase } from "./baseTypes";
import type { useCanvasActions } from "./hooks/useCanvasActions";
import type { useZoomNavigation } from "./hooks/useZoomNavigation";

/** Everything the pointer and key handlers need. Built once per render in SpaceCanvas. */
export type CanvasController = CanvasBase & {
  zoom: ReturnType<typeof useZoomNavigation>;
  actions: ReturnType<typeof useCanvasActions>;
  carryInto: (item: ChildSpaceItem) => void;
  brush: ReturnType<typeof useBrushStore.getState>;
  library: ReturnType<typeof useLibraryStore.getState>["library"];
};
