import type { Id } from "@/domain/library/library";
import { create } from "zustand";

/** The words being typed in the in-place editor, before they are saved. */
export const useTextDraftStore = create<{
  draft: { object: Id; placement: string; text: string } | null;
}>()(() => ({ draft: null }));
