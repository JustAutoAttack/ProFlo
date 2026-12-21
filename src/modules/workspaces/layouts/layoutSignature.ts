import type { DockviewApi } from "dockview-react";
import { useCollapseStore } from "../dock/collapse/collapseStore";
import { normalizeLayout } from "./normalizeLayout";

/** A fingerprint of the arrangement as it is now: panels, splits, sizes and collapsed docks. */
export function layoutSignature(dock: DockviewApi): string {
  const collapsed = Object.keys(useCollapseStore.getState().collapsed).sort();
  return JSON.stringify({ dock: normalizeLayout(dock.toJSON()), collapsed });
}
