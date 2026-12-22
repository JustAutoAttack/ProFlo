import { create } from "zustand";
import { blockedReason } from "@/domain/shortcuts/blocked";
import {
  DEFAULTS,
  DEFINITIONS,
  conflictFor,
  eventToCombo,
  mouseEventToCombo,
  formatCombo,
  isCombo,
  type ShortcutId,
} from "@/domain/shortcuts/registry";

const STORAGE_KEY = "proflo.shortcuts";

type Bindings = Record<ShortcutId, string>;

function load(): Bindings {
  const bindings: Bindings = { ...DEFAULTS };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (raw && typeof raw === "object") {
      const saved = raw as Record<string, unknown>;
      for (const def of DEFINITIONS) {
        const value = saved[def.id];
        // A saved combo that is now blocked falls back to the default
        if (
          typeof value === "string" &&
          isCombo(value) &&
          !blockedReason(value, def.id)
        ) {
          bindings[def.id] = value;
        }
      }
    }
  } catch {
    // Unreadable settings fall back to the defaults
  }
  return bindings;
}

/** Only what differs from the defaults is stored. */
function save(bindings: Bindings) {
  const changed: Record<string, string> = {};
  for (const def of DEFINITIONS) {
    if (bindings[def.id] !== def.combo) changed[def.id] = bindings[def.id];
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changed));
  } catch {
    // Storage may be unavailable. The bindings still work for this session.
  }
}

type ShortcutStore = {
  bindings: Bindings;
  /** True while the capture dialog is open, so no shortcut fires. */
  capturing: boolean;
  setCapturing: (capturing: boolean) => void;
  /** Blocked combos are ignored. The capture dialog already refuses them. */
  setBinding: (id: ShortcutId, combo: string) => void;
  /**
   * Puts a shortcut back to its default. If another shortcut already uses that default,
   * nothing changes and the name of the one that uses it is returned.
   */
  reset: (id: ShortcutId) => string | null;
  resetAll: () => void;
};

export const useShortcutStore = create<ShortcutStore>()((set, get) => ({
  bindings: load(),
  capturing: false,
  setCapturing: (capturing) => set({ capturing }),
  setBinding: (id, combo) =>
    set((state) => {
      if (blockedReason(combo, id)) return state;
      const bindings = { ...state.bindings, [id]: combo };
      save(bindings);
      return { bindings };
    }),
  reset: (id) => {
    const state = get();
    const clash = conflictFor(DEFAULTS[id], id, state.bindings);
    if (clash) return clash;
    const bindings = { ...state.bindings, [id]: DEFAULTS[id] };
    save(bindings);
    set({ bindings });
    return null;
  },
  resetAll: () =>
    set(() => {
      const bindings = { ...DEFAULTS };
      save(bindings);
      return { bindings };
    }),
}));

/** Which shortcut a key press triggers, or null. Nothing fires while a shortcut is being captured. */
export function idForEvent(event: KeyboardEvent): ShortcutId | null {
  const state = useShortcutStore.getState();
  if (state.capturing) return null;
  const combo = eventToCombo(event);
  if (!combo) return null;
  for (const def of DEFINITIONS) {
    if (state.bindings[def.id] === combo) return def.id;
  }
  return null;
}

/** Which shortcut a mouse button press triggers, or null. */
export function idForMouseEvent(
  event: MouseEvent | PointerEvent,
): ShortcutId | null {
  const state = useShortcutStore.getState();
  if (state.capturing) return null;

  const combo = mouseEventToCombo(event);
  if (!combo) return null;

  for (const def of DEFINITIONS) {
    if (state.bindings[def.id] === combo) return def.id;
  }

  return null;
}

export function matchesMouse(
  event: MouseEvent | PointerEvent,
  id: ShortcutId,
): boolean {
  return idForMouseEvent(event) === id;
}

export function matches(event: KeyboardEvent, id: ShortcutId): boolean {
  return idForEvent(event) === id;
}

/** The current binding as text, for menus and tooltips. Updates when it changes. */
export function useShortcutLabel(id: ShortcutId): string {
  return formatCombo(useShortcutStore((state) => state.bindings[id]));
}
