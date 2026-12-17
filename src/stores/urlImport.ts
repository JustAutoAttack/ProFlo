import { create } from "zustand";

type UrlImportStore = {
  handler: ((url: string) => void) | null;
  ask: (handler: (url: string) => void) => void;
  close: () => void;
};

export const useUrlImportStore = create<UrlImportStore>()((set) => ({
  handler: null,
  ask: (handler) => set({ handler }),
  close: () => set({ handler: null }),
}));
