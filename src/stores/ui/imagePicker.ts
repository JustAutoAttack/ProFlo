import { create } from "zustand";

type Request = {
  multiple: boolean;
  selected: string[];
  resolve: (picked: string[] | null) => void;
};

type ImagePickerStore = {
  request: Request | null;
  /** Asks for images from the library. Resolves to asset ids, or null if cancelled. */
  ask: (options: {
    multiple: boolean;
    selected: string[];
  }) => Promise<string[] | null>;
  finish: (picked: string[] | null) => void;
};

export const useImagePicker = create<ImagePickerStore>()((set, get) => ({
  request: null,
  ask: (options) =>
    new Promise((resolve) => {
      get().request?.resolve(null);
      set({ request: { ...options, resolve } });
    }),
  finish: (picked) => {
    get().request?.resolve(picked);
    set({ request: null });
  },
}));
