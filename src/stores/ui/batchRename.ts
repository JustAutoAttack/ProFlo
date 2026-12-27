import type { Id } from "@/domain/library/library";
import { create } from "zustand";

export type BatchRenameItem = { object: Id; title: string };

type BatchRenameStore = {
  /** The objects waiting to be renamed, in the order they are numbered. Null while closed. */
  items: BatchRenameItem[] | null;
  open: (items: BatchRenameItem[]) => void;
  close: () => void;
};

export const useBatchRenameStore = create<BatchRenameStore>()((set) => ({
  items: null,
  open: (items) => set({ items }),
  close: () => set({ items: null }),
}));
