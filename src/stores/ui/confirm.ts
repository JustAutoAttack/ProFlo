import { create } from "zustand";

export type ConfirmRequest = {
  title: string;
  description: string;
  confirmLabel: string;
  /** Shows the confirm button in the destructive color. */
  destructive?: boolean;
  /** The text that must be typed before the confirm button works. */
  requireText?: string;
  onConfirm: () => void;
};

type ConfirmStore = {
  request: ConfirmRequest | null;
  ask: (request: ConfirmRequest) => void;
  close: () => void;
};

export const useConfirmStore = create<ConfirmStore>()((set) => ({
  request: null,
  ask: (request) => set({ request }),
  close: () => set({ request: null }),
}));
