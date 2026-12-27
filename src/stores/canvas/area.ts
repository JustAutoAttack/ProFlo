import { create } from "zustand";
import type { Rect } from "@/domain/canvas/space";

/** The last selection box that was dragged, in the space's own units. */
export type Area = {
  canvasId: string;
  space: string;
  rect: Rect;
  /** How far the box is turned about its middle, to sit square to the view. */
  degrees: number;
};

type AreaStore = {
  area: Area | null;
  set: (area: Area) => void;
  clear: () => void;
};

export const useAreaStore = create<AreaStore>()((set) => ({
  area: null,
  set: (area) => set({ area }),
  clear: () => set({ area: null }),
}));
