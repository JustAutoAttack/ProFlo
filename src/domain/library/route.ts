import { placementsIn, type Id, type LibraryState } from "./library";

/** The shortest chain of spaces from `start` to `target`, or null if it cannot be reached. */
export function routeTo(
  library: LibraryState,
  start: Id,
  target: Id,
): Id[] | null {
  const queue: Id[][] = [[start]];
  const seen = new Set<Id>([start]);
  while (queue.length > 0) {
    const route = queue.shift()!;
    const here = route[route.length - 1];
    if (here === target) return route;
    for (const placement of placementsIn(library, here)) {
      const object = library.objects[placement.object];
      if (object?.kind !== "space" || object.trash || seen.has(object.id)) {
        continue;
      }
      seen.add(object.id);
      queue.push([...route, object.id]);
    }
  }
  return null;
}
