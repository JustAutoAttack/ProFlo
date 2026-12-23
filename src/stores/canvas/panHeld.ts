import { create } from "zustand";

/** The canvas where the hold-to-pan key is down, so its toolbar can show Pan. */
export const usePanHeldStore = create<{ canvasId: string | null }>()(() => ({
  canvasId: null,
}));
