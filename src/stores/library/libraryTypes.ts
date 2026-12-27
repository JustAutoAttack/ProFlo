import type { History } from "@/domain/library/history";
import type {
  Id,
  LibraryState,
  NewNode,
  PlacementMove,
  PlacementRect,
} from "@/domain/library/library";
import type { Crop, Rect } from "@/domain/canvas/space";
import type { TagState } from "@/domain/library/tags";
import type { ThumbMode } from "@/domain/settings/thumbnailMode";

export type LibraryStore = {
  ready: boolean;
  library: LibraryState;
  canUndo: boolean;
  canRedo: boolean;
  /** This session's edits, for the History panel. Rust keeps the real undo stack. */
  history: History;
  /** Every tag, and which objects carry which. */
  tags: TagState;
  error: string | null;
  load: () => Promise<void>;
  /** Fills a brand-new library with the sample, once. Does nothing to a library that has been seeded. */
  seed: (nodes: NewNode[]) => Promise<void>;
  /** Creates a project: a new root space with nothing in it. Returns its id, or null if it failed. */
  createProject: (title: string) => Promise<Id | null>;
  /** Deletes a project and everything in it for good. Clears undo history. */
  deleteProject: (project: Id) => Promise<void>;
  /** Adds a project from a project file. Returns its id, or null if it failed. */
  importProject: (path: string) => Promise<Id | null>;
  /** Each create returns the new object's id, or null if it failed. */
  createSpace: (parent: Id, title: string, rect: Rect) => Promise<Id | null>;
  createImage: (
    parent: Id,
    title: string,
    assetId: string,
    rect: Rect,
  ) => Promise<Id | null>;
  /** Places items already in the library, as one undo step. */
  placeContent: (
    parent: Id,
    ids: string[],
    at: { x: number; y: number },
    size: number,
    onPlaced?: (placements: Id[]) => void,
  ) => Promise<void>;
  /** Returns a message for each file that could not be imported. */
  importImages: (
    parent: Id,
    paths: string[],
    at: { x: number; y: number },
    size: number,
    onProgress?: (done: number, total: number) => void,
    onPlaced?: (placements: Id[]) => void,
  ) => Promise<string[]>;
  /** Downloads an image and places it. Returns a message if it failed. */
  importUrl: (
    parent: Id,
    url: string,
    at: { x: number; y: number },
    size: number,
    onPlaced?: (placements: Id[]) => void,
  ) => Promise<string[]>;
  /** Creates a text or drawing. Returns the new placement's id, or null if it failed. */
  settle: (
    changes: { placement: Id; rect: Rect; rotation: number }[],
  ) => Promise<void>;
  createContent: (
    parent: Id,
    kind: "text" | "drawing" | "shape" | "comment",
    title: string,
    data: string,
    rect: Rect,
  ) => Promise<Id | null>;
  /** Replaces a text's or drawing's content and style. */
  setData: (object: Id, data: string) => Promise<void>;
  restack: (placements: Id[], toFront: boolean) => Promise<void>;
  convertToSpace: (placement: Id) => Promise<void>;
  /** Asks for a picture and gives it to an image, everywhere it appears. */
  replaceImage: (object: Id) => Promise<void>;
  convertToProject: (placement: Id) => Promise<void>;
  /** Puts items directly above `above` in a space's stack, or at the bottom. */
  reorderItems: (moves: PlacementMove[], above: Id | null) => Promise<void>;
  chooseCover: (object: Id) => Promise<void>;
  clearCover: (object: Id) => Promise<void>;
  rename: (object: Id, title: string) => Promise<void>;
  /** Renames several objects as one undo step. */
  renameMany: (items: { object: Id; title: string }[]) => Promise<void>;
  /** A hex color, or null for the default look. */
  setBackground: (object: Id, color: string | null) => Promise<void>;
  setBorder: (object: Id, color: string | null) => Promise<void>;
  setGrid: (object: Id, color: string | null) => Promise<void>;
  /** Leaves a space's contents out of the tree, or puts them back. */
  setHideInTree: (object: Id, hide: boolean) => Promise<void>;
  /** How a space's thumbnail is made. `items` are the images chosen for "images" mode. */
  setThumbnail: (object: Id, mode: ThumbMode, items: string[]) => Promise<void>;
  setRect: (placement: Id, rect: Rect) => Promise<void>;
  setRects: (changes: PlacementRect[]) => Promise<void>;
  deleteItem: (placement: Id) => Promise<void>;
  /** Deletes all of them as one undo step. */
  deleteItems: (placements: Id[]) => Promise<void>;
  /** Independent copies, each with a copy of everything inside it. Returns the new placement ids. */
  copyItems: (copies: PlacementMove[]) => Promise<Id[]>;
  /** More appearances of the same objects. Returns the new placement ids. */
  linkItems: (links: PlacementMove[]) => Promise<Id[]>;
  /** Breaks links, so each placement has its own independent object. */
  makeOriginal: (placements: Id[]) => Promise<void>;
  restoreFromTrash: (placements: Id[], space: Id) => Promise<void>;
  deleteForever: (placements: Id[]) => Promise<void>;
  emptyTrash: () => Promise<void>;
  /** Moves a space's contents out into the space around it and removes the empty frame. */
  dissolveSpace: (placement: Id) => Promise<void>;
  /** Degrees clockwise. Any number is fine: Rust wraps it into 0 to 360. */
  setRotation: (placement: Id, degrees: number) => Promise<void>;
  /** The visible part of an image as fractions, or null to show all of it. */
  setCrop: (placement: Id, crop: Crop | null) => Promise<void>;
  /** Returns the id of the new space, or null if it failed. */
  moveToNewSpace: (placements: Id[], title: string) => Promise<Id | null>;
  moveItems: (moves: PlacementMove[]) => Promise<void>;
  group: (placements: Id[]) => Promise<void>;
  ungroup: (placements: Id[]) => Promise<void>;
  /** Piles items at the positions given and groups them. Ungroup reverses it. */
  stack: (changes: PlacementRect[]) => Promise<void>;
  /** Puts the tag with this name on the objects, creating it if needed. One undo step. */
  addTag: (name: string, objects: Id[]) => Promise<void>;
  removeTag: (tag: Id, objects: Id[]) => Promise<void>;
  /** Renames a tag everywhere at once. */
  renameTag: (tag: Id, name: string) => Promise<void>;
  /** Deletes a tag and takes it off everything that had it. */
  deleteTag: (tag: Id) => Promise<void>;
  /** Makes a tag that is not on anything yet. */
  createTag: (name: string) => Promise<void>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  /** Undoes or redoes until `target` edits are applied. 0 is the start of the session. */
  jumpTo: (target: Id) => Promise<void>;
  /** Saves a backup. Resolves to the file's path, or null if cancelled or it failed. */
  exportLibrary: () => Promise<string | null>;
  /** Backs up to the backup folder with no questions. Resolves to the file's path, or null if it failed. */
  backUpNow: () => Promise<string | null>;
  /**
   * Replaces the whole library with a backup. Resolves to true if it was restored.
   * Undo history is cleared, so callers should also reset navigation and selection,
   * which may point at items that no longer exist.
   */
  restoreLibrary: (path: string) => Promise<boolean>;
};
