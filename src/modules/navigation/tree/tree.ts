import type { Id } from "@/domain/library/library";
import { create } from "zustand";
import { parseId } from "@/domain/library/library";
import { loadJson, saveJson } from "@/lib/persisted";

const KEY = "ui.tree";
const LIBRARY = "library";

/** Used by a Library panel that has not opened any rows yet. */
export const NO_ROWS: Set<Id> = new Set();

type TreeStore = {
  /** Placement ids of the open rows, one set for each Library panel (by panel id). */
  sets: Record<string, Set<Id>>;
  /** The first Library's rows. Kept for code that still reads them. */
  expanded: Set<Id>;
  load: () => Promise<void>;
  toggleIn: (panel: string, id: Id) => void;
  /** Opens these rows in one Library panel. */
  expandIn: (panel: string, ids: Id[]) => void;
  toggle: (id: Id) => void;
  /** Opens these rows in every Library panel and leaves the others as they are. */
  expand: (ids: Id[]) => void;
};

function remember(sets: Record<string, Set<Id>>) {
  const out: Record<string, Id[]> = {};
  for (const [panel, rows] of Object.entries(sets)) out[panel] = [...rows];
  saveJson(KEY, out);
}

function commit(sets: Record<string, Set<Id>>) {
  return { sets, expanded: sets[LIBRARY] ?? NO_ROWS };
}

export const useTreeStore = create<TreeStore>()((set, get) => ({
  sets: {},
  expanded: NO_ROWS,
  load: async () => {
    const value = await loadJson(KEY);
    let saved: Record<string, unknown> = {};
    // The first version saved one list for the only Library
    if (Array.isArray(value)) saved = { [LIBRARY]: value };
    else if (value && typeof value === "object") {
      saved = value as Record<string, unknown>;
    }
    const next = { ...get().sets };
    for (const [panel, list] of Object.entries(saved)) {
      if (!Array.isArray(list)) continue;
      const ids = list.map(parseId).filter((id) => id !== null);
      next[panel] = new Set([...ids, ...(next[panel] ?? [])]);
    }
    set(commit(next));
  },
  toggleIn: (panel, id) => {
    const rows = new Set(get().sets[panel] ?? []);
    if (rows.has(id)) rows.delete(id);
    else rows.add(id);
    const next = { ...get().sets, [panel]: rows };
    set(commit(next));
    remember(next);
  },
  expandIn: (panel, ids) => {
    const rows = new Set(get().sets[panel] ?? []);
    for (const id of ids) rows.add(id);
    const next = { ...get().sets, [panel]: rows };
    set(commit(next));
    remember(next);
  },
  toggle: (id) => get().toggleIn(LIBRARY, id),
  expand: (ids) => {
    const current = get().sets;
    const next: Record<string, Set<Id>> = {};
    for (const panel of new Set([...Object.keys(current), LIBRARY])) {
      const rows = new Set(current[panel] ?? []);
      for (const id of ids) rows.add(id);
      next[panel] = rows;
    }
    set(commit(next));
    remember(next);
  },
}));
