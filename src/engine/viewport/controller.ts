import type { ChildSpaceItem } from "@/domain/canvas/space";
import type { useBrushStore } from "@/stores/canvas/brush";
import type { useLibraryStore } from "@/stores/library/library";
import type { ViewportBase } from "./baseTypes";
import type { useViewportActions } from "./hooks/useViewportActions";
import type { useZoomNavigation } from "./navigation/useZoomNavigation";
import type { useViewTurn } from "./navigation/useViewTurn";

/** Everything the pointer and key handlers need. Built once per render in Viewport. */
export type ViewportController = ViewportBase & {
  zoom: ReturnType<typeof useZoomNavigation>;
  turning: ReturnType<typeof useViewTurn>;
  actions: ReturnType<typeof useViewportActions>;
  carryInto: (item: ChildSpaceItem) => void;
  brush: ReturnType<typeof useBrushStore.getState>;
  library: ReturnType<typeof useLibraryStore.getState>["library"];
};
