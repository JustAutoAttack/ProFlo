import { create } from "zustand";
import { loadJson, saveJson } from "@/lib/persisted";

const KEY = "ui.eraser";
export const MIN_ERASER = 4;
export const MAX_ERASER = 160;

type EraserStore = {
  /** Diameter on screen, in pixels. */
  size: number;
  loaded: boolean;
  load: () => Promise<void>;
  setSize: (size: number) => void;
};

export const useEraserStore = create<EraserStore>()((set, get) => ({
  size: 24,
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const value = (await loadJson(KEY)) as { size?: unknown } | null;
    const size = value?.size;
    set({
      loaded: true,
      ...(typeof size === "number" && size >= MIN_ERASER && size <= MAX_ERASER
        ? { size }
        : {}),
    });
  },
  setSize: (size) => {
    const clean = Math.min(MAX_ERASER, Math.max(MIN_ERASER, Math.round(size)));
    set({ size: clean });
    saveJson(KEY, { size: clean });
  },
}));
