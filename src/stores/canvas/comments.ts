import type { Id } from "@/domain/library/library";
import { create } from "zustand";
import type { Point } from "@/domain/canvas/geometry";

type CommentStore = {
  /** The pin whose thread is showing. */
  open: Id | null;
  /** A comment being written that has nothing posted yet. */
  draft: { canvasId: string; space: Id; at: Point } | null;
  /** Where pins being dragged are just now, by placement id. */
  moving: Record<string, { x: number; y: number }> | null;
  setMoving: (moving: CommentStore["moving"]) => void;
  show: (placement: Id) => void;
  start: (canvasId: string, space: Id, at: Point) => void;
  close: () => void;
};

export const useCommentStore = create<CommentStore>()((set) => ({
  open: null,
  draft: null,
  moving: null,
  setMoving: (moving) => set({ moving }),
  show: (open) => set({ open, draft: null }),
  start: (canvasId, space, at) =>
    set({ open: null, draft: { canvasId, space, at } }),
  close: () => set({ open: null, draft: null }),
}));
