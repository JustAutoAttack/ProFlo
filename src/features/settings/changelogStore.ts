import { create } from "zustand";

type ChangelogDialogStore = {
  open: boolean;
  show: () => void;
  setOpen: (open: boolean) => void;
};

/** Whether the changelog dialog is open. Opened from About and the Dashboard. */
export const useChangelogDialog = create<ChangelogDialogStore>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  setOpen: (open) => set({ open }),
}));
