import type { Id } from "@/domain/library/library";
import type { SpaceItem, SpaceStore } from "@/domain/canvas/space";

/** Adds the rest of every group that any of the ids belongs to, so a group is always selected whole. */
export function withGroups(items: SpaceItem[], ids: string[]): string[] {
  // perf: Set lookups so a large selection does not make this O(n^2)
  const wanted = new Set(ids);
  const groups = new Set<Id>();
  for (const item of items) {
    if (wanted.has(item.id) && item.group != null) groups.add(item.group);
  }
  const out: string[] = [];
  for (const item of items) {
    if (wanted.has(item.id) || (item.group != null && groups.has(item.group))) {
      out.push(item.id);
    }
  }
  return out;
}

/** The space path down to the space holding an item, and the item itself. */
export function findItem(
  store: SpaceStore,
  itemId: string,
): { path: string[]; item: SpaceItem } | null {
  const seen = new Set<string>();
  function visit(path: string[]): { path: string[]; item: SpaceItem } | null {
    const id = path[path.length - 1];
    if (seen.has(id)) return null;
    seen.add(id);
    for (const item of store.spaces[id].items) {
      if (item.id === itemId) return { path, item };
      if (item.kind === "space") {
        const found = visit([...path, item.spaceId]);
        if (found) return found;
      }
    }
    return null;
  }
  return visit([store.rootId]);
}
