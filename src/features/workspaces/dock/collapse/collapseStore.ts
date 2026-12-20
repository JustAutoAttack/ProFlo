import { create } from "zustand";
import { loadJson, saveJson } from "@/stores/persisted";

const KEY = "ui.dock-collapsed";

export type SavedSize = { width: number; height: number };

/** Collapsed docks by group id, with the size each had when it was collapsed. */
export type CollapsedMap = Record<string, SavedSize>;

type CollapseStore = {
  collapsed: CollapsedMap;
  load: () => Promise<void>;
  collapse: (id: string, size: SavedSize) => void;
  expand: (id: string) => void;
  prune: (ids: string[]) => void;
  /** Swaps the whole set, as when a saved layout is applied. */
  replace: (collapsed: CollapsedMap) => void;
};

function remember(collapsed: CollapsedMap) {
  saveJson(KEY, collapsed);
}

export const useCollapseStore = create<CollapseStore>()((set, get) => ({
  collapsed: {},
  load: async () => {
    const value = await loadJson(KEY);
    if (typeof value !== "object" || value === null) return;
    const next: CollapsedMap = {};
    for (const [id, entry] of Object.entries(value)) {
      const { width, height } = (entry ?? {}) as Partial<SavedSize>;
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
