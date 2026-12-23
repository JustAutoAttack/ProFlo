import type { Edit, Id, Snapshot, Tag, TagLink } from "./library";

/** Every tag, and which objects carry which. Kept apart from the placements and objects. */
export type TagState = {
  tags: Record<Id, Tag>;
  /** Keyed "tag:object". */
  links: Record<string, TagLink>;
};

const linkKey = (tag: Id, object: Id) => `${tag}:${object}`;

export function emptyTags(): TagState {
  return { tags: {}, links: {} };
}

export function tagsFromSnapshot(
  snapshot: Pick<Snapshot, "tags" | "tagLinks">,
): TagState {
  const state = emptyTags();
  for (const tag of snapshot.tags ?? []) state.tags[tag.id] = tag;
  for (const link of snapshot.tagLinks ?? []) {
    state.links[linkKey(link.tag, link.object)] = link;
  }
  return state;
}

const TAG_EDIT_TYPES = new Set<string>([
  "addTag",
  "removeTag",
  "setTagName",
  "tagObject",
  "untagObject",
]);

/**
 * Replays the tag edits of an action into a new state. Any other edits are ignored, and if
 * there are none the same state comes back, so things cached on it stay valid.
 */
export function applyTagEdits(state: TagState, edits: Edit[]): TagState {
  if (!edits.some((edit) => TAG_EDIT_TYPES.has(edit.type))) return state;
  const tags = { ...state.tags };
  const links = { ...state.links };
  for (const edit of edits) {
    switch (edit.type) {
      case "addTag":
        tags[edit.tag.id] = edit.tag;
        break;
      case "removeTag":
        delete tags[edit.tag.id];
        break;
      case "setTagName": {
        const tag = tags[edit.tag];
        if (!tag) {
          throw new Error(
            `The interface is out of sync with the library (tag ${edit.tag})`,
          );
        }
        tags[edit.tag] = { ...tag, name: edit.to };
        break;
      }
      case "tagObject":
        links[linkKey(edit.tag, edit.object)] = {
          tag: edit.tag,
          object: edit.object,
        };
        break;
      case "untagObject":
        delete links[linkKey(edit.tag, edit.object)];
        break;
    }
  }
  return { tags, links };
}

type Index = { byObject: Map<Id, Id[]>; counts: Map<Id, number> };
const indexCache = new WeakMap<TagState["links"], Index>();

function indexOf(state: TagState): Index {
  const cached = indexCache.get(state.links);
  if (cached) return cached;
  const byObject = new Map<Id, Id[]>();
  const counts = new Map<Id, number>();
  for (const link of Object.values(state.links)) {
    const list = byObject.get(link.object);
    if (list) list.push(link.tag);
    else byObject.set(link.object, [link.tag]);
    counts.set(link.tag, (counts.get(link.tag) ?? 0) + 1);
  }
  const index = { byObject, counts };
  indexCache.set(state.links, index);
  return index;
}

const byName = (a: Tag, b: Tag) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** Every tag, by name. */
export function allTags(state: TagState): Tag[] {
  return Object.values(state.tags).sort(byName);
}

/** The tags on one object, by name. */
export function tagsOf(state: TagState, object: Id): Tag[] {
  const ids = indexOf(state).byObject.get(object) ?? [];
  return ids
    .map((id) => state.tags[id])
    .filter((tag): tag is Tag => tag !== undefined)
    .sort(byName);
}

/** How many objects carry a tag. */
export function usageCount(state: TagState, tag: Id): number {
  return indexOf(state).counts.get(tag) ?? 0;
}

/** The top-level tag with this name, ignoring case and surrounding spaces. */
export function findTagByName(state: TagState, name: string): Tag | undefined {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return undefined;
  return Object.values(state.tags).find(
    (tag) => !tag.parent && !tag.project && tag.name.toLowerCase() === wanted,
  );
}
