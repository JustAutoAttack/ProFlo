import { parseText } from "@/domain/canvas/annotations";
import { parseComment } from "@/domain/canvas/comments";
import {
  trashId,
  type Id,
  type LibraryObject,
  type LibraryState,
  type Placement,
} from "./library";
import { tagsOf, type TagState } from "./tags";

export type FilterKind = LibraryObject["kind"];
export const FILTER_KINDS: FilterKind[] = [
  "space",
  "image",
  "document",
  "text",
  "drawing",
  "shape",
  "comment",
];

/** What the search bar asks for. Every part that is set must match. */
export type Filter = { text: string; tags: Id[]; kinds: FilterKind[] };

export const EMPTY_FILTER: Filter = { text: "", tags: [], kinds: [] };

export function isFilterActive(filter: Filter): boolean {
  return (
    filter.text.trim() !== "" ||
    filter.tags.length > 0 ||
    filter.kinds.length > 0
  );
}

export type FilterResult = {
  /** Placements that do not match and hold nothing that does. Drawn faint, never removed. */
  flagged: Set<Id>;
  /** Placements that match on their own. */
  matched: Set<Id>;
  /** How many placements match on their own. */
  matches: number;
};

function contentOf(object: LibraryObject): string {
  if (object.kind === "text" && object.data) {
    return String(parseText(object.data).text ?? "");
  }
  if (object.kind === "comment") {
    return parseComment(object.data)
      .map((message) => message.text)
      .join("\n");
  }
  return "";
}

/**
 * Decides which placements the filter flags. A placement matches when its type is one of the
 * chosen types, it carries every chosen tag, and its title, text or tag names contain the typed
 * words. A space that holds a match anywhere inside it is not flagged, so you can still find
 * the way to what you searched for. Items in the Trash are never flagged: they are not drawn.
 */
export function computeFiltered(
  library: LibraryState,
  tagState: TagState,
  filter: Filter,
): FilterResult {
  const result: FilterResult = {
    flagged: new Set<Id>(),
    matched: new Set<Id>(),
    matches: 0,
  };
  if (!isFilterActive(filter)) return result;

  const needle = filter.text.trim().toLowerCase();
  // A tag that was deleted while it was a filter no longer narrows anything
  const wanted = filter.tags.filter((id) => tagState.tags[id] !== undefined);
  const trash = trashId(library);

  const bySpace = new Map<Id, Placement[]>();
  for (const placement of Object.values(library.placements)) {
    if (placement.space === trash) continue;
    const list = bySpace.get(placement.space);
    if (list) list.push(placement);
    else bySpace.set(placement.space, [placement]);
  }

  const seen = new Map<Id, boolean>();
  function matches(object: LibraryObject): boolean {
    const known = seen.get(object.id);
    if (known !== undefined) return known;
    let ok = true;
    if (filter.kinds.length > 0 && !filter.kinds.includes(object.kind))
      ok = false;
    const own = tagsOf(tagState, object.id);
    if (ok && wanted.length > 0) {
      const have = new Set(own.map((tag) => tag.id));
      ok = wanted.every((id) => have.has(id));
    }
    if (ok && needle) {
      ok =
        object.title.toLowerCase().includes(needle) ||
        contentOf(object).toLowerCase().includes(needle) ||
        own.some((tag) => tag.name.toLowerCase().includes(needle));
    }
    seen.set(object.id, ok);
    return ok;
  }

  const reach = new Map<Id, boolean>();
  const visiting = new Set<Id>();
  function holdsMatch(space: Id): boolean {
    const known = reach.get(space);
    if (known !== undefined) return known;
    if (visiting.has(space)) return false; // a loop of links
    visiting.add(space);
    let found = false;
    for (const placement of bySpace.get(space) ?? []) {
      const object = library.objects[placement.object];
      if (!object) continue;
      if (
        matches(object) ||
        (object.kind === "space" && holdsMatch(object.id))
      ) {
        found = true;
        break;
      }
    }
    visiting.delete(space);
    // A "no" reached while cutting a loop short may be wrong, so only keep it at the top
    if (found || visiting.size === 0) reach.set(space, found);
    return found;
  }

  for (const list of bySpace.values()) {
    for (const placement of list) {
      const object = library.objects[placement.object];
      if (!object) continue;
      const direct = matches(object);
      if (direct) {
        result.matches++;
        result.matched.add(placement.id);
      }
      if (!direct && !(object.kind === "space" && holdsMatch(object.id))) {
        result.flagged.add(placement.id);
      }
    }
  }
  return result;
}
