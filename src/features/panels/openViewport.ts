let handler: ((path: number[]) => void) | null = null;

/** AppShell registers how to open a canvas, so menus can ask for one. */
export function setOpenViewportHandler(
  next: ((path: number[]) => void) | null,
) {
  handler = next;
}

/** Opens a new canvas inside the last space of the path (space ids, project first). */
export function openInNewViewport(path: number[]) {
  handler?.(path);
}

/** The shortest path of space ids from the root to a space, or null if it cannot be reached. */
export function pathToSpace(
  root: number,
  target: number,
  childSpaces: (space: number) => number[],
): number[] | null {
  const queue = [[root]];
  const seen = new Set([root]);
  for (const path of queue) {
    const last = path[path.length - 1];
    if (last === target) return path;
    for (const child of childSpaces(last)) {
      if (seen.has(child)) continue;
      seen.add(child);
      queue.push([...path, child]);
    }
  }
  return null;
}
