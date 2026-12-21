import type { DockviewApi } from "dockview-react";

let getter: (() => DockviewApi | null) | null = null;

/** useAppDock registers where the dock is, so shortcuts can reach it. */
export function setDockGetter(next: (() => DockviewApi | null) | null) {
  getter = next;
}

export function currentDock(): DockviewApi | null {
  return getter ? getter() : null;
}
