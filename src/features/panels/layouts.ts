import { create } from "zustand";
import type { DockviewApi } from "dockview-react";
import { loadJson, saveJson } from "@/stores/persisted";
import { applyCollapse, useCollapseStore } from "./collapse";
import { openPanel } from "./registry";

const KEY = "ui.layouts";
export const MAX_NAME = 40;

/** Sizes are compared in steps of this many pixels, so a rounding jitter is not a change. */
const SIZE_STEP = 8;

type Collapsed = Record<string, { width: number; height: number }>;

/** One saved arrangement: the dock, and which docks were collapsed in it. */
export type SavedLayout = {
  dock: unknown;
  collapsed: Collapsed;
  savedAt: number;
};

/**
 * True while a saved layout is being put in place, so the dock's own events (panels removed
 * and added, collapsed docks opening) do not treat it as the person closing things.
 */
export const layoutState = { switching: false };

function normalize(value: unknown): unknown {
  if (typeof value === "number") {
    return Math.round(value / SIZE_STEP) * SIZE_STEP;
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      // Which tab or dock is active is not part of the arrangement
      if (key === "activeGroup" || key === "activeView") continue;
      out[key] = normalize(entry);
    }
    return out;
  }
  return value;
}

/** A fingerprint of the arrangement as it is now: panels, splits, sizes and collapsed docks. */
export function layoutSignature(dock: DockviewApi): string {
  const collapsed = Object.keys(useCollapseStore.getState().collapsed).sort();
  return JSON.stringify({ dock: normalize(dock.toJSON()), collapsed });
}

type LayoutsStore = {
  layouts: Record<string, SavedLayout>;
  /** The layout last saved or switched to. */
  current: string | null;
  /** The fingerprint of `current` as it was when saved or switched to. */
  sig: string | null;
  /** The panels differ from the current layout. */
  dirty: boolean;
  loaded: boolean;
  /** The layout Reset layout returns to. Null means the app's own default. */
  preferred: string | null;
  setPreferred: (name: string | null) => void;
  load: () => Promise<void>;
  /** Saves the dock as `name` (replacing a layout of that name). Returns the name used. */
  save: (name: string, dock: DockviewApi) => string | null;
  apply: (name: string, dock: DockviewApi) => boolean;
  remove: (name: string) => void;
  /** False if the new name is empty or already taken. */
  rename: (name: string, next: string) => boolean;
  /** Compares the dock with the current layout. Safe to call often. */
  refreshDirty: (dock: DockviewApi) => void;
};

function remember(
  layouts: Record<string, SavedLayout>,
  current: string | null,
  sig: string | null,
) {
  const { preferred } = useLayoutsStore.getState();
  saveJson(KEY, { layouts, current, sig, preferred });
}

function readCollapsed(value: unknown): Collapsed {
  const out: Collapsed = {};
  if (typeof value !== "object" || value === null) return out;
  for (const [id, entry] of Object.entries(value)) {
    const { width, height } = (entry ?? {}) as {
      width?: unknown;
      height?: unknown;
    };
    if (typeof width === "number" && typeof height === "number") {
      out[id] = { width, height };
    }
  }
  return out;
}

export const useLayoutsStore = create<LayoutsStore>()((set, get) => ({
  layouts: {},
  current: null,
  sig: null,
  dirty: false,
  loaded: false,
  preferred: null,
  setPreferred: (name) => {
    const { layouts, current, sig } = get();
    if (name !== null && !layouts[name]) return;
    set({ preferred: name });
    remember(layouts, current, sig);
  },
  load: async () => {
    if (get().loaded) return;
    const value = await loadJson(KEY);
    const layouts: Record<string, SavedLayout> = {};
    let current: string | null = null;
    let sig: string | null = null;
    let preferred: string | null = null;
    if (value && typeof value === "object") {
      const data = value as {
        layouts?: unknown;
        current?: unknown;
        sig?: unknown;
        preferred?: unknown;
      };
      if (data.layouts && typeof data.layouts === "object") {
        for (const [name, entry] of Object.entries(data.layouts)) {
          const saved = entry as Partial<SavedLayout> | null;
          if (!saved || typeof saved.dock !== "object" || saved.dock === null) {
            continue;
          }
          layouts[name] = {
            dock: saved.dock,
            collapsed: readCollapsed(saved.collapsed),
            savedAt: typeof saved.savedAt === "number" ? saved.savedAt : 0,
          };
        }
      }
      if (typeof data.preferred === "string" && data.preferred in layouts) {
        preferred = data.preferred;
      }
      if (typeof data.current === "string" && data.current in layouts) {
        current = data.current;
        if (typeof data.sig === "string") sig = data.sig;
      }
    }
    set({
      layouts: { ...layouts, ...get().layouts },
      current,
      sig,
      preferred,
      dirty: false,
      loaded: true,
    });
  },
  save: (name, dock) => {
    const clean = name.trim().slice(0, MAX_NAME);
    if (!clean) return null;
    const { layouts } = get();
    const key =
      Object.keys(layouts).find(
        (other) => other.toLowerCase() === clean.toLowerCase(),
      ) ?? clean;
    const next = {
      ...layouts,
      [key]: {
        dock: dock.toJSON(),
        collapsed: { ...useCollapseStore.getState().collapsed },
        savedAt: Date.now(),
      },
    };
    const sig = layoutSignature(dock);
    set({ layouts: next, current: key, sig, dirty: false });
    remember(next, key, sig);
    return key;
  },
  apply: (name, dock) => {
    const entry = get().layouts[name];
    if (!entry) return false;
    layoutState.switching = true;
    try {
      useCollapseStore.getState().replace(entry.collapsed);
      try {
        dock.fromJSON(entry.dock as Parameters<DockviewApi["fromJSON"]>[0]);
      } catch {
        dock.clear();
      }
      if (!dock.getPanel("canvas")) openPanel(dock, "canvas");
    } finally {
      layoutState.switching = false;
    }
    applyCollapse(dock);
    set({ current: name, sig: null, dirty: false });
    remember(get().layouts, name, null);
    settleBaseline(dock, name);
    return true;
  },
  remove: (name) => {
    const next = { ...get().layouts };
    delete next[name];
    const removedCurrent = get().current === name;
    const current = removedCurrent ? null : get().current;
    const sig = removedCurrent ? null : get().sig;
    set({
      layouts: next,
      current,
      sig,
      dirty: removedCurrent ? false : get().dirty,
      preferred: get().preferred === name ? null : get().preferred,
    });
    remember(next, current, sig);
  },
  rename: (name, next) => {
    const clean = next.trim().slice(0, MAX_NAME);
    const { layouts, current, sig, preferred } = get();
    if (!clean || !layouts[name]) return false;
    const taken = Object.keys(layouts).some(
      (other) => other !== name && other.toLowerCase() === clean.toLowerCase(),
    );
    if (taken) return false;
    const renamed = { ...layouts };
    delete renamed[name];
    renamed[clean] = layouts[name];
    const nextCurrent = current === name ? clean : current;
    set({
      layouts: renamed,
      current: nextCurrent,
      preferred: preferred === name ? clean : preferred,
    });
    remember(renamed, nextCurrent, sig);
    return true;
  },
  refreshDirty: (dock) => {
    const { current, sig, layouts } = get();
    if (!get().loaded) return;
    if (current === null) {
      if (get().dirty) set({ dirty: false });
      return;
    }
    const live = layoutSignature(dock);
    if (sig === null) {
      // No fingerprint yet: what is on screen now is the starting point
      set({ sig: live, dirty: false });
      remember(layouts, current, live);
      return;
    }
    const dirty = live !== sig;
    if (dirty !== get().dirty) set({ dirty });
  },
}));

/** After a layout is put in place and the docks have settled, that is what "unchanged" means. */
function settleBaseline(dock: DockviewApi, name: string) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const state = useLayoutsStore.getState();
      if (state.current !== name) return;
      const sig = layoutSignature(dock);
      useLayoutsStore.setState({ sig, dirty: false });
      remember(state.layouts, name, sig);
    }),
  );
}
