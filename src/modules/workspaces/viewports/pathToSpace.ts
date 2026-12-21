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
