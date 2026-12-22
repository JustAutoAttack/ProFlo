import { create } from "zustand";
import type { Id } from "@/domain/library/library";

type ClipboardStore = {
  /** Placement ids that were copied or cut. Nothing moves until you paste. */
  placements: Id[];
  mode: "copy" | "cut" | null;
  set: (placements: Id[], mode: "copy" | "cut") => void;
  clear: () => void;
};

export const useClipboardStore = create<ClipboardStore>()((set) => ({
  placements: [],
  mode: null,
  set: (placements, mode) => set({ placements, mode }),
  clear: () => set({ placements: [], mode: null }),
}));
