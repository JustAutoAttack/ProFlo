import type { MouseEvent, PointerEvent } from "react";
import type { Id } from "@/domain/library/library";

export type TreeControls = {
  dropTarget: Id | null;
  /** The insertion line: the row it is on, and which edge. */
  dropLine: { beside: Id; side: "above" | "below" } | null;
  /** While searching, the only rows to show, all open. */
  found: Set<Id> | null;
  renaming: Id | null;
  startDrag: (event: PointerEvent<HTMLElement>, placementId: Id) => void;
  /** True once, right after a drag ends, so the click that follows it is ignored. */
  consumeDrag: () => boolean;
  openMenu: (event: MouseEvent<HTMLElement>, placementId: Id | null) => void;
  finishRename: (object: Id, title: string | null) => void;
};

export type MenuState = { x: number; y: number; placement: Id | null };
