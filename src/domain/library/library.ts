import type { Crop, Rect } from "@/domain/canvas/space";
import type { ThumbMode, ThumbSetting } from "@/domain/settings/thumbnailMode";

export type Id = string;

/** The UUID an integer id from 1.1.2 or earlier turned into. Matches migration 0007. */
export function legacyId(number: number): Id {
  return `00000000-0000-7000-8000-${number.toString(16).padStart(12, "0")}`;
}

/** The global space. It exists from the start. */
export const ROOT_ID: Id = legacyId(1);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Reads a saved id, converting one saved as an integer. Null if it is neither. */
export function parseId(value: unknown): Id | null {
  if (typeof value === "string") return UUID.test(value) ? value : null;
  return Number.isInteger(value) && (value as number) > 0
    ? legacyId(value as number)
    : null;
}

/** Sorts ids. New ids sort by the time they were made. */
export function compareIds(a: Id, b: Id): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export type LibraryObject =
  | {
      id: Id;
      title: string;
      kind: "space";
      /** "#rrggbb". Missing or null means the default look. */
      background?: string | null;
      border?: string | null;
      grid?: string | null;
      cover?: string | null;
      /** True for a project: the root space of its own world, never placed anywhere. */
      project?: boolean;
      /** True for the one hidden space that holds deleted items. */
      trash?: boolean;
      /** True if the tree leaves out what is inside this space. */
      hideInTree?: boolean;
      /** How the thumbnail is made. Missing means auto. */
      thumbMode?: ThumbMode;
      /** Placement ids of the images chosen for the "images" thumbnail. */
      thumbItems?: string[];
      data?: string | null;
    }
  | {
      id: Id;
      title: string;
      kind: "image";
      assetId: string;
    }
  | {
      id: Id;
      title: string;
      kind: "document";
      assetId: string;
      /** The document's colors. */
      data?: string | null;
    }
  | {
      id: Id;
      title: string;
      kind: "text" | "drawing" | "shape" | "comment";
      data?: string | null;
    };

/** What a stacked placement was before. */
export type Pile = { dx: number; dy: number; group?: Id | null };

export type Placement = {
  id: Id;
  space: Id;
  object: Id;
  rect: Rect;
  group?: Id | null;
  order?: number;
  /** Degrees clockwise, images only. */
  rotation?: number;
  crop?: Crop | null;
  pile?: Pile | null;
};

/** A label for spaces and images. Objects hold its id, so renaming it renames it everywhere. */
export type Tag = {
  id: Id;
  name: string;
  /** The tag this one sits under. Not used by the interface yet. */
  parent?: Id | null;
  /** The project this tag belongs to, or null for a global one. Not used yet. */
  project?: Id | null;
};

/** One tag on one object. */
export type TagLink = { tag: Id; object: Id };

export type PlacementRect = { placement: Id; rect: Rect };
export type PlacementMove = { placement: Id; space: Id; rect: Rect };

/** Mirrors the Rust `Edit`. Rust sends these back after every action. */
export type Edit =
  | { type: "addObject"; object: LibraryObject }
  | { type: "removeObject"; object: LibraryObject }
  | { type: "addPlacement"; placement: Placement }
  | { type: "removePlacement"; placement: Placement }
  | { type: "setTitle"; object: Id; from: string; to: string }
  | {
      type: "setBackground";
      object: Id;
      from: string | null;
      to: string | null;
    }
  | { type: "setBorder"; object: Id; from: string | null; to: string | null }
  | { type: "setGrid"; object: Id; from: string | null; to: string | null }
  | { type: "setRect"; placement: Id; from: Rect; to: Rect }
  | { type: "setGroup"; placement: Id; from: Id | null; to: Id | null }
  | { type: "setSpace"; placement: Id; from: Id; to: Id }
  | { type: "setOrder"; placement: Id; from: number; to: number }
  | { type: "setCover"; object: Id; from: string | null; to: string | null }
  | { type: "setHideInTree"; object: Id; from: boolean; to: boolean }
  | { type: "setThumbnail"; object: Id; from: ThumbSetting; to: ThumbSetting }
  | { type: "setRotation"; placement: Id; from: number; to: number }
  | { type: "setCrop"; placement: Id; from: Crop | null; to: Crop | null }
  | { type: "setData"; object: Id; from: string | null; to: string | null }
  | { type: "setPile"; placement: Id; from: Pile | null; to: Pile | null }
  | { type: "setAsset"; object: Id; from: string; to: string }
  | { type: "setProject"; object: Id; from: boolean; to: boolean }
  | { type: "addTag"; tag: Tag }
  | { type: "removeTag"; tag: Tag }
  | { type: "setTagName"; tag: Id; from: string; to: string }
  | { type: "tagObject"; object: Id; tag: Id }
  | { type: "untagObject"; object: Id; tag: Id };

export type Applied = {
  label: string;
  edits: Edit[];
  canUndo: boolean;
  canRedo: boolean;
};

export type Snapshot = {
  objects: LibraryObject[];
  placements: Placement[];
  tags?: Tag[];
  tagLinks?: TagLink[];
  canUndo: boolean;
  canRedo: boolean;
};

export type LibraryState = {
  objects: Record<Id, LibraryObject>;
  placements: Record<Id, Placement>;
};

export function emptyLibrary(): LibraryState {
  return { objects: {}, placements: {} };
}

export function fromSnapshot(snapshot: Snapshot): LibraryState {
  const state = emptyLibrary();
  for (const object of snapshot.objects) state.objects[object.id] = object;
  for (const placement of snapshot.placements) {
    state.placements[placement.id] = placement;
  }
  return state;
}

/**
 * Replays edits into a new state, leaving the old one untouched. Rust has already validated
 * them, so a mismatch here means the two sides are out of sync and it throws.
 */
export function applyEdits(state: LibraryState, edits: Edit[]): LibraryState {
  const objects = { ...state.objects };
  const placements = { ...state.placements };

  for (const edit of edits) {
    switch (edit.type) {
      case "addObject":
        if (objects[edit.object.id]) throw outOfSync(edit.object.id);
        objects[edit.object.id] = edit.object;
        break;
      case "removeObject":
        if (!objects[edit.object.id]) throw outOfSync(edit.object.id);
        delete objects[edit.object.id];
        break;
      case "addPlacement":
        if (placements[edit.placement.id]) throw outOfSync(edit.placement.id);
        placements[edit.placement.id] = edit.placement;
        break;
      case "removePlacement":
        if (!placements[edit.placement.id]) throw outOfSync(edit.placement.id);
        delete placements[edit.placement.id];
        break;
      case "setTitle": {
        const object = objects[edit.object];
        if (!object) throw outOfSync(edit.object);
        objects[edit.object] = { ...object, title: edit.to };
        break;
      }
      case "setBackground": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, background: edit.to };
        break;
      }
      case "setBorder": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, border: edit.to };
        break;
      }
      case "setGrid": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, grid: edit.to };
        break;
      }
      case "setRect": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, rect: edit.to };
        break;
      }
      case "setGroup": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, group: edit.to };
        break;
      }
      case "setCover": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, cover: edit.to };
        break;
      }
      case "setHideInTree": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, hideInTree: edit.to };
        break;
      }
      case "setThumbnail": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = {
          ...object,
          thumbMode: edit.to.mode,
          thumbItems: edit.to.items,
        };
        break;
      }
      case "setRotation": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, rotation: edit.to };
        break;
      }
      case "setCrop": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, crop: edit.to };
        break;
      }
      case "setData": {
        const object = objects[edit.object];
        if (!object || object.kind === "space" || object.kind === "image") {
          throw outOfSync(edit.object);
        }
        objects[edit.object] = { ...object, data: edit.to } as LibraryObject;
        break;
      }
      case "setAsset": {
        const object = objects[edit.object];
        if (!object || object.kind !== "image") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, assetId: edit.to };
        break;
      }
      case "setProject": {
        const object = objects[edit.object];
        if (!object || object.kind !== "space") throw outOfSync(edit.object);
        objects[edit.object] = { ...object, project: edit.to };
        break;
      }
      case "setPile": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, pile: edit.to };
        break;
      }
      case "setOrder": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, order: edit.to };
        break;
      }
      case "setSpace": {
        const placement = placements[edit.placement];
        if (!placement) throw outOfSync(edit.placement);
        placements[edit.placement] = { ...placement, space: edit.to };
        break;
      }
    }
  }
  return { objects, placements };
}

function outOfSync(id: Id): Error {
  return new Error(`The interface is out of sync with the library (id ${id})`);
}

/** Everything placed directly inside a space, in id order. */
export function placementsIn(state: LibraryState, space: Id): Placement[] {
  return Object.values(state.placements)
    .filter((placement) => placement.space === space)
    .sort((a, b) => compareIds(a.id, b.id));
}

/** The id of the object an action created, if it created one. */
export function createdObjectId(applied: Applied): Id | null {
  for (const edit of applied.edits) {
    if (edit.type === "addObject") return edit.object.id;
  }
  return null;
}

/** The hidden space that holds deleted items, or null if nothing has been deleted yet. */
export function trashId(state: LibraryState): Id | null {
  for (const object of Object.values(state.objects)) {
    if (object.kind === "space" && object.trash) return object.id;
  }
  return null;
}

/** What is in the Trash, in id order. */
export function trashedPlacements(state: LibraryState): Placement[] {
  const trash = trashId(state);
  return trash === null ? [] : placementsIn(state, trash);
}

/** The placements an action created directly, not the ones inside copies it made. */
export function createdPlacementIds(applied: Applied): Id[] {
  const added = new Set<Id>();
  for (const edit of applied.edits) {
    if (edit.type === "addObject") added.add(edit.object.id);
  }
  const ids: Id[] = [];
  for (const edit of applied.edits) {
    if (edit.type === "addPlacement" && !added.has(edit.placement.space)) {
      ids.push(edit.placement.id);
    }
  }
  return ids;
}

/** A starting tree for `seed_sample` and `create_tree`. Ids are assigned by Rust. */
export type NewNode = {
  title: string;
  rect: Rect;
} & (
  | { kind: "space"; children?: NewNode[] }
  | { kind: "image" | "document"; assetId: string }
);

type Appearances = Map<Id, Placement[]>;
const appearanceCache = new WeakMap<LibraryState["placements"], Appearances>();

function appearanceIndex(state: LibraryState): Appearances {
  const cached = appearanceCache.get(state.placements);
  if (cached) return cached;
  const trash = trashId(state);
  const index: Appearances = new Map();
  for (const placement of Object.values(state.placements)) {
    if (placement.space === trash) continue;
    const list = index.get(placement.object);
    if (list) list.push(placement);
    else index.set(placement.object, [placement]);
  }
  for (const list of index.values())
    list.sort((a, b) => compareIds(a.id, b.id));
  appearanceCache.set(state.placements, index);
  return index;
}

/** Every place an object appears, oldest first. The first is the original. */
export function appearancesOf(state: LibraryState, object: Id): Placement[] {
  return appearanceIndex(state).get(object) ?? [];
}

/** True for a placement that is a link: another appearance of something placed earlier. */
export function isLinkPlacement(state: LibraryState, placement: Id): boolean {
  const found = state.placements[placement];
  if (!found) return false;
  const list = appearancesOf(state, found.object);
  return list.length > 1 && list[0].id !== placement;
}
