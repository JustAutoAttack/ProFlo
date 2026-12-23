import { create } from "zustand";

type TrashUiStore = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

export const useTrashUiStore = create<TrashUiStore>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

export function openTrash() {
  useTrashUiStore.getState().setOpen(true);
}
