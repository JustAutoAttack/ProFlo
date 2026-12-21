import type { DockviewApi } from "dockview-react";
import { IS_MAIN, scoped } from "@/ipc/windowLabel";
import { loadJson, saveJson } from "@/stores/persisted";

const LAYOUT_KEY = "ui.dock-layout";

export function loadLayout(): Promise<unknown> {
  return loadJson(
    scoped(LAYOUT_KEY),
    IS_MAIN ? "proflo-dock-layout" : undefined,
  );
}

export function saveLayout(api: DockviewApi) {
  saveJson(scoped(LAYOUT_KEY), api.toJSON());
}
