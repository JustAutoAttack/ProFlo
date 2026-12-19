import { create } from "zustand";
import { useShortcutStore } from "@/features/shortcuts/store";
import { loadJson, saveJson } from "./persisted";

const KEY = "ui.radial-options";

export type RadialSize = "small" | "medium" | "large";

/** Distance from the centre to each slot, and the slot's diameter, in pixels. */
export const RADIAL_SIZES: Record<RadialSize, { ring: number; chip: number }> =
  {
    small: { ring: 92, chip: 36 },
    medium: { ring: 112, chip: 44 },
    large: { ring: 140, chip: 56 },
  };

/** What opens the menu, and so what releasing it means. */
export type RadialTrigger =
  { kind: "mouse"; button: number } | { kind: "key"; code: string };

const NAMED_BUTTONS = new Map<string, number>([
  ["MouseLeft", 0],
  ["MouseMiddle", 1],
  ["MouseRight", 2],
]);

/** The trigger inside a combo such as "Shift+MouseMiddle" or "Alt+KeyQ". */
export function triggerOf(combo: string): RadialTrigger {
  const code = combo.split("+").pop() ?? "";
  const named = NAMED_BUTTONS.get(code);
  if (named !== undefined) return { kind: "mouse", button: named };
  const numbered = /^Mouse(\d+)$/.exec(code);
  if (numbered) return { kind: "mouse", button: Number(numbered[1]) - 1 };
  return { kind: "key", code };
}

/** The bit a mouse button sets in PointerEvent.buttons (left 1, right 2, middle 4, back 8, forward 16). */
const BUTTON_BITS = [1, 4, 2, 8, 16];

export function buttonMask(button: number): number {
  return BUTTON_BITS[button] ?? 1 << button;
}

/** Where the pointer last was, in window coordinates. Null until it has moved. */
export const pointer: { x: number | null; y: number | null } = {
  x: null,
  y: null,
};

/** A key that was held when the menu was dismissed with Esc: ignored until it is let go. */
let blockedCode: string | null = null;

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    true,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      if (event.code === blockedCode) blockedCode = null;
    },
    true,
  );
  window.addEventListener("blur", () => {
    blockedCode = null;
  });
}

type Options = { hideEmpty: boolean; size: RadialSize };

type RadialStore = Options & {
  /** Where the radial menu was opened, and on which canvas. Null while it is closed. */
  at: { viewportId: string; x: number; y: number } | null;
  /** What opened it. Null while it is closed. */
  trigger: RadialTrigger | null;
  loaded: boolean;
  /**
   * Opens the menu. The trigger comes from the current "Quick slots radial menu" shortcut.
   * A key opens it under the pointer, a mouse button at the point given.
   */
  open: (viewportId: string, x: number, y: number) => void;
  /** `blockRepeat` is for Esc: the trigger key is still held and must not reopen it. */
  close: (blockRepeat?: boolean) => void;
  load: () => Promise<void>;
  setOption: (patch: Partial<Options>) => void;
};

export const useRadialStore = create<RadialStore>()((set, get) => ({
  at: null,
  trigger: null,
  hideEmpty: false,
  size: "medium",
  loaded: false,
  open: (viewportId, x, y) => {
    if (get().at || blockedCode) return;
    const trigger = triggerOf(
      useShortcutStore.getState().bindings["view.radialMenu"],
    );
    const here =
      trigger.kind === "key" && pointer.x !== null && pointer.y !== null
        ? { x: pointer.x, y: pointer.y }
        : { x, y };
    set({ at: { viewportId, ...here }, trigger });
  },
  close: (blockRepeat = false) => {
    const { trigger } = get();
    if (blockRepeat === true && trigger?.kind === "key") {
      blockedCode = trigger.code;
    }
    set({ at: null, trigger: null });
  },
  load: async () => {
    if (get().loaded) return;
    const value = (await loadJson(KEY)) as Partial<
      Record<keyof Options, unknown>
    > | null;
    set({
      loaded: true,
      hideEmpty:
        typeof value?.hideEmpty === "boolean"
          ? value.hideEmpty
          : get().hideEmpty,
      size:
        value?.size === "small" ||
        value?.size === "medium" ||
        value?.size === "large"
          ? value.size
          : get().size,
    });
  },
  setOption: (patch) => {
    set(patch);
    const { hideEmpty, size } = get();
    saveJson(KEY, { hideEmpty, size });
  },
}));
