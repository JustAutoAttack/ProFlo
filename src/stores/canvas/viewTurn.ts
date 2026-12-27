import { create } from "zustand";
import { NO_TURN, type Turn } from "@/domain/canvas/geometry";

export const ROTATE_STEPS = [5, 15, 30, 45, 90];

type ViewTurnStore = {
  /** By canvas id. A canvas with no entry is upright. */
  turns: Record<string, Turn>;
  /** Degrees per rotate. */
  step: number;
  set: (canvasId: string, turn: Turn) => void;
  setStep: (step: number) => void;
};

export const useViewTurnStore = create<ViewTurnStore>()((set) => ({
  turns: {},
  step: 15,
  set: (canvasId, turn) =>
    set((state) => ({ turns: { ...state.turns, [canvasId]: turn } })),
  setStep: (step) => set({ step }),
}));

export const turnOf = (canvasId: string) =>
  useViewTurnStore.getState().turns[canvasId] ?? NO_TURN;
