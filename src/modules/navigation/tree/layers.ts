import { compareIds } from "@/domain/library/library";
import {
  placementsIn,
  type Id,
  type LibraryState,
  type Placement,
} from "@/domain/library/library";
import type { TagState } from "@/domain/library/tags";

const stackOf = (placement: Placement) => placement.order ?? 0;

/** A space's contents as layers: the one drawn on top comes first. */
export function layersIn(library: LibraryState, space: Id): Placement[] {
  return placementsIn(library, space).sort(
    (a, b) => stackOf(b) - stackOf(a) || compareIds(b.id, a.id),
  );
}

/** The words on a text or comment, or nothing. */
function wordsOf(data: string | null | undefined): string {
  try {
    const text = JSON.parse(data ?? "{}")?.text;
    return typeof text === "string" ? text : "";
  } catch {
    return "";
  }
}

/**
 * The rows a search keeps: every match by title, words or tag name, and the rows leading
 * to it. Contents hidden from the tree stay hidden.
 */
export function searchRows(
  library: LibraryState,
  tags: TagState,
  query: string,
): Set<Id> {
  const needle = query.trim().toLowerCase();
  const has = (text: string) => text.toLowerCase().includes(needle);

  const tagged = new Set<Id>();
  for (const link of Object.values(tags.links)) {
    const tag = tags.tags[link.tag];
    if (tag && has(tag.name)) tagged.add(link.object);
  }

  const placed = new Map<Id, Placement[]>();
  for (const placement of Object.values(library.placements)) {
    const list = placed.get(placement.object);
    if (list) list.push(placement);
    else placed.set(placement.object, [placement]);
  }

  // Start from the matches and walk up. Each object is queued once, so loops end.
  const queue = Object.values(library.objects)
    .filter(
      (object) =>
        tagged.has(object.id) ||
        has(object.title) ||
        ((object.kind === "text" || object.kind === "comment") &&
          has(wordsOf(object.data))),
    )
    .map((object) => object.id);
  const queued = new Set(queue);
  const rows = new Set<Id>();
  for (let i = 0; i < queue.length; i++) {
    for (const placement of placed.get(queue[i]) ?? []) {
      const parent = library.objects[placement.space];
      if (parent?.kind === "space" && parent.hideInTree) continue;
      rows.add(placement.id);
      if (!queued.has(placement.space)) {
        queued.add(placement.space);
        queue.push(placement.space);
      }
    }
  }
  return rows;
}
