import { create } from "zustand";

/** Placements the eraser has touched and not yet deleted. They fade out meanwhile. */
export const useErasingStore = create<{
  ids: string[];
  set: (ids: string[]) => void;
}>()((set) => ({ ids: [], set: (ids) => set({ ids }) }));
