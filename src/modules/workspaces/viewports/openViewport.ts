let handler: ((path: number[]) => void) | null = null;

/** useAppDock registers how to open a canvas, so menus can ask for one. */
export function setOpenViewportHandler(
  next: ((path: number[]) => void) | null,
) {
  handler = next;
}

/** Opens a new canvas inside the last space of the path (space ids, project first). */
export function openInNewViewport(path: number[]) {
  handler?.(path);
}
