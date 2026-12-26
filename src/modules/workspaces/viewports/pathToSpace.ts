import type { Id } from "@/domain/library/library";
/** The shortest path of space ids from the root to a space, or null if it cannot be reached. */
export function pathToSpace(
  root: Id,
  target: Id,
  childSpaces: (space: Id) => Id[],
): Id[] | null {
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
