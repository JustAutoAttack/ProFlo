import type { DockviewApi } from "dockview-react";
import { useLayoutsStore } from "../layouts/layoutsStore";
import { openPanel } from "../panels/panelActions";

/** Library on the left, Details on the right, the canvas taking about 80%. */
export function buildDefaultLayout(dock: DockviewApi) {
  openPanel(dock, "library");
  openPanel(dock, "details");
  requestAnimationFrame(() => {
    const side = Math.max(240, Math.round(dock.width * 0.1));
    for (const id of ["library", "details"]) {
      dock.getPanel(id)?.api.setSize({ width: side });
    }
  });
}

/** The chosen default layout if there is one, otherwise the app's built-in one. */
export function resetToDefaultLayout(dock: DockviewApi) {
  const { preferred, apply } = useLayoutsStore.getState();
  if (preferred && apply(preferred, dock)) return;
  dock.clear();
  openPanel(dock, "canvas");
  buildDefaultLayout(dock);
}
