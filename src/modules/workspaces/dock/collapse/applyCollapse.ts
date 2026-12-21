import type { DockviewApi, DockviewGroupPanel } from "dockview-react";
import { COLLAPSED_SIZE, OPEN_MIN } from "./collapseConstants";
import { useCollapseStore } from "./collapseStore";
import { leafIds, planLimits, type GridNode, type Limits } from "./gridPlan";

type Constrainable = { setConstraints?: (limits: Limits) => void };

const applied = new Map<string, string>();

/** Brings every dock's size limits in line with what is collapsed. Safe to call often. */
export function applyCollapse(api: DockviewApi) {
  const grid = (
    api.toJSON() as unknown as {
      grid?: { root: GridNode; orientation: string };
    }
  ).grid;
  if (!grid) return;

  const store = useCollapseStore.getState();
  const ids = new Set<string>();
  leafIds(grid.root, ids);

  // Docks that no longer exist forget that they were collapsed
  const stale = Object.keys(store.collapsed).filter((id) => !ids.has(id));
  if (stale.length > 0) {
    store.prune(stale);
    return;
  }
  for (const id of [...applied.keys()]) if (!ids.has(id)) applied.delete(id);

  const collapsed = new Set(Object.keys(store.collapsed));
  if (collapsed.size === 0 && applied.size === 0) return;

  const horizontal = String(grid.orientation).toUpperCase() === "HORIZONTAL";
  const limits = planLimits(grid.root, horizontal, collapsed);
  for (const group of api.groups) {
    const next = limits.get(group.id);
    if (!next) continue;
    const key = JSON.stringify(next);
    if (applied.get(group.id) === key) continue;
    applied.set(group.id, key);
    (group.api as unknown as Constrainable).setConstraints?.(next);
  }
}

/** Collapses a dock, or brings it back at the size it had. */
export function toggleCollapse(group: DockviewGroupPanel) {
  const store = useCollapseStore.getState();
  const saved = store.collapsed[group.id];
  if (!saved) {
    store.collapse(group.id, {
      width: group.api.width,
      height: group.api.height,
    });
    return;
  }
  const thinWide = group.api.width <= COLLAPSED_SIZE + 4;
  const thinTall = group.api.height <= COLLAPSED_SIZE + 4;
  // Stretched (everything was collapsed): restore both ways
  const both = !thinWide && !thinTall;
  store.expand(group.id);
  requestAnimationFrame(() =>
    group.api.setSize({
      width: both || thinWide ? Math.max(saved.width, OPEN_MIN) : undefined,
      height: both || thinTall ? Math.max(saved.height, OPEN_MIN) : undefined,
    }),
  );
}
