import { create } from "zustand";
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

type Options = { hideEmpty: boolean; size: RadialSize };

type RadialStore = Options & {
  /** Where the radial menu was opened, and on which canvas. Null while it is closed. */
  at: { viewportId: string; x: number; y: number } | null;
  loaded: boolean;
  open: (viewportId: string, x: number, y: number) => void;
  close: () => void;
  load: () => Promise<void>;
  setOption: (patch: Partial<Options>) => void;
};

export const useRadialStore = create<RadialStore>()((set, get) => ({
  at: null,
  hideEmpty: false,
  size: "medium",
  loaded: false,
  open: (viewportId, x, y) => set({ at: { viewportId, x, y } }),
  close: () => set({ at: null }),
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
