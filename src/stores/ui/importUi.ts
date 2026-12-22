import { create } from "zustand";

type ImportUiStore = {
  progress: { done: number; total: number } | null;
  setProgress: (progress: { done: number; total: number } | null) => void;
};

export const useImportUiStore = create<ImportUiStore>()((set) => ({
  progress: null,
  setProgress: (progress) => set({ progress }),
}));
