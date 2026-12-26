import type { Id } from "@/domain/library/library";
let handler: ((path: Id[]) => void) | null = null;

/** useAppDock registers how to open a canvas, so menus can ask for one. */
export function setOpenViewportHandler(next: ((path: Id[]) => void) | null) {
  handler = next;
}

/** Opens a new canvas inside the last space of the path (space ids, project first). */
export function openInNewViewport(path: Id[]) {
  handler?.(path);
}
