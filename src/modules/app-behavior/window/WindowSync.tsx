import { useEffect } from "react";
import { emit, listen } from "@/ipc";
import { onLibraryChanged } from "@/ipc/sync";
import type { Id } from "@/domain/library/library";
import { useCanvasStore } from "@/stores/canvas/canvas";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useSelectionStore } from "@/stores/canvas/selection";
import { WINDOW_LABEL } from "@/ipc/windowLabel";
import { useAssetStore } from "@/stores/library/assets";
import { useLibraryStore } from "@/stores/library/library";

/** Reloads the library when another window changed it. Renders nothing. */
export default function WindowSync() {
  useEffect(() => {
    let timer: number | undefined;
    const sub = onLibraryChanged((source) => {
      if (source === WINDOW_LABEL) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void useAssetStore
          .getState()
          .load()
          .catch(() => undefined)
          .then(() => useLibraryStore.getState().load());
      }, 60);
    }).catch(() => null);
    return () => {
      window.clearTimeout(timer);
      void sub.then((unlisten) => unlisten?.());
    };
  }, []);

  // A window with no canvas (a torn-off Details or Library) shows what the others have selected
  useEffect(() => {
    const unsubscribe = useSelectionStore.subscribe(({ selected, space }) => {
      if (useCanvasStore.getState().ids.length === 0) return;
      const { path } = useNavigationStore.getState();
      void emit("selection-changed", {
        source: WINDOW_LABEL,
        selected,
        space,
        path,
      }).catch(() => undefined);
    });
    const sub = listen<{
      source: string;
      selected: string[];
      space: Id;
      path: Id[];
    }>("selection-changed", ({ payload }) => {
      const { source, selected, space, path } = payload;
      if (source === WINDOW_LABEL) return;
      if (useCanvasStore.getState().ids.length > 0) return;
      useNavigationStore.getState().setPath(path);
      useSelectionStore.setState({ selected, space });
    }).catch(() => null);
    return () => {
      unsubscribe();
      void sub.then((unlisten) => unlisten?.());
    };
  }, []);
  return null;
}
