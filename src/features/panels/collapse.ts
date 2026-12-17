import { useEffect, useState } from "react";
import { create } from "zustand";
import type {
  DockviewApi,
  DockviewGroupPanel,
  DockviewPanelApi,
} from "dockview-react";
import { loadJson, saveJson } from "@/stores/persisted";

/** How thick a collapsed dock is along the axis it collapses on. */
export const COLLAPSED_SIZE = 32;

const KEY = "ui.dock-collapsed";
const OPEN_MIN = 100;
const OPEN_MAX = Number.MAX_SAFE_INTEGER;

type Saved = { width: number; height: number };

type CollapseStore = {
  /** Collapsed docks by group id, with the size each had when it was collapsed. */
  collapsed: Record<string, Saved>;
  load: () => Promise<void>;
  collapse: (id: string, size: Saved) => void;
  expand: (id: string) => void;
  prune: (ids: string[]) => void;
  /** Swaps the whole set, as when a saved layout is applied. */
  replace: (collapsed: Record<string, Saved>) => void;
};

function remember(collapsed: Record<string, Saved>) {
  saveJson(KEY, collapsed);
}

export const useCollapseStore = create<CollapseStore>()((set, get) => ({
  collapsed: {},
  load: async () => {
    const value = await loadJson(KEY);
    if (typeof value !== "object" || value === null) return;
    const next: Record<string, Saved> = {};
    for (const [id, entry] of Object.entries(value)) {
      const { width, height } = (entry ?? {}) as Partial<Saved>;
      if (
        typeof width === "number" &&
        typeof height === "number" &&
        Number.isFinite(width) &&
        Number.isFinite(height)
      ) {
        next[id] = { width, height };
      }
    }
    set({ collapsed: { ...next, ...get().collapsed } });
  },
  collapse: (id, size) => {
    const next = { ...get().collapsed, [id]: size };
    set({ collapsed: next });
    remember(next);
  },
  expand: (id) => {
    const next = { ...get().collapsed };
    delete next[id];
    set({ collapsed: next });
    remember(next);
  },
  prune: (ids) => {
    const next = { ...get().collapsed };
    for (const id of ids) delete next[id];
    set({ collapsed: next });
    remember(next);
  },
  replace: (collapsed) => {
    const next = { ...collapsed };
    set({ collapsed: next });
    remember(next);
  },
}));

/** True while the group a panel sits in is collapsed (the panel follows it when moved). */
export function useGroupCollapsed(api: DockviewPanelApi): boolean {
  const [groupId, setGroupId] = useState(() => api.group.id);
  useEffect(() => {
    const sub = api.onDidGroupChange(() => setGroupId(api.group.id));
    return () => sub.dispose();
  }, [api]);
  return useCollapseStore((state) => groupId in state.collapsed);
}

// ---------------------------------------------------------------- layout planning

type Leaf = { type: "leaf"; data: { id: string } };
type Branch = { type: "branch"; data: GridNode[] };
type GridNode = Leaf | Branch;

type Limits = {
  minimumWidth: number;
  maximumWidth: number;
  minimumHeight: number;
  maximumHeight: number;
};

type Constrainable = { setConstraints?: (limits: Limits) => void };

function openLimits(): Limits {
  return {
    minimumWidth: OPEN_MIN,
    maximumWidth: OPEN_MAX,
    minimumHeight: OPEN_MIN,
    maximumHeight: OPEN_MAX,
  };
}

function leafIds(node: GridNode, into: Set<string>) {
  if (node.type === "leaf") into.add(node.data.id);
  else node.data.forEach((child) => leafIds(child, into));
}

/**
 * Each dock collapses along the axis its siblings are split on. A column whose docks
 * are all collapsed collapses as a whole along its own parent's axis. When everything
 * in a split is collapsed there is nothing left to take the space, so those stretch.
 */
function plan(root: GridNode, horizontal: boolean, collapsed: Set<string>) {
  const out = new Map<string, Limits>();
  const done = (node: GridNode): boolean =>
    node.type === "leaf" ? collapsed.has(node.data.id) : node.data.every(done);

  function walk(node: GridNode, across: boolean, inherited: Limits) {
    if (node.type === "leaf") {
      out.set(node.data.id, inherited);
      return;
    }
    const all = node.data.every(done);
    for (const child of node.data) {
      const limits = { ...inherited };
      if (!all && done(child)) {
        if (across) {
          limits.minimumWidth = COLLAPSED_SIZE;
          limits.maximumWidth = COLLAPSED_SIZE;
        } else {
          limits.minimumHeight = COLLAPSED_SIZE;
          limits.maximumHeight = COLLAPSED_SIZE;
        }
      }
      walk(child, !across, limits);
    }
  }

  walk(root, horizontal, openLimits());
  return out;
}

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
  const limits = plan(grid.root, horizontal, collapsed);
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
