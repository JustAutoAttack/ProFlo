let handler: (() => void) | null = null;

/** useAppDock registers how to reset the dock, so Settings can do it too. */
export function setResetHandler(next: (() => void) | null) {
  handler = next;
}

/** Resets the dock to the default layout. Returns false if no dock is mounted. */
export function resetDockLayout(): boolean {
  if (!handler) return false;
  handler();
  return true;
}
