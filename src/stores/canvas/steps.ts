import { create } from "zustand";

type StepStore = {
  /** Degrees per rotation step. */
  rotate: number;
  /** Percent per scale step. */
  scale: number;
  /** While on, every rotation is a multiple of the rotation step. */
  snapRotate: boolean;
  /** While on, every resize moves in whole scale steps. */
  snapScale: boolean;
  setRotate: (degrees: number) => void;
  setScale: (percent: number) => void;
  toggleSnapRotate: () => void;
  toggleSnapScale: () => void;
};

export const useStepStore = create<StepStore>()((set) => ({
  rotate: 15,
  scale: 10,
  snapRotate: false,
  snapScale: false,
  setRotate: (rotate) => set({ rotate: Math.min(180, Math.max(1, rotate)) }),
  setScale: (scale) => set({ scale: Math.min(100, Math.max(1, scale)) }),
  toggleSnapRotate: () => set((state) => ({ snapRotate: !state.snapRotate })),
  toggleSnapScale: () => set((state) => ({ snapScale: !state.snapScale })),
}));
