import { create } from "zustand";
import type { DockviewApi } from "dockview-react";
import { loadJson, saveJson } from "@/stores/persisted";
import { applyCollapse } from "../dock/collapse/applyCollapse";
import { useCollapseStore } from "../dock/collapse/collapseStore";
import { openPanel } from "../panels/panelActions";
import { layoutSignature } from "./layoutSignature";
import { layoutState } from "./layoutState";
import { parseLayoutsFile } from "./parseLayouts";
import type { SavedLayout } from "./types";

const KEY = "ui.layouts";
export const MAX_NAME = 40;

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
    const parsed = parseLayoutsFile(await loadJson(KEY));
    set({
      layouts: { ...parsed.layouts, ...get().layouts },
      current: parsed.current,
      sig: parsed.sig,
      preferred: parsed.preferred,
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
