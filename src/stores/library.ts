import { create } from "zustand";
import { announceLibraryChanged } from "../ipc/sync";
import { WINDOW_LABEL } from "../ipc/windowLabel";
import {
  clearCover,
  importImages,
  importUrl as importUrlIpc,
  setCover,
} from "../ipc/assets";
import * as backupIpc from "../ipc/backup";
import * as ipc from "../ipc/library";
import * as organizeIpc from "../ipc/organize";
import * as projectIpc from "../ipc/project";
import {
  applyEdits,
  createdObjectId,
  createdPlacementIds,
  emptyLibrary,
  fromSnapshot,
  type Applied,
  type Id,
  type LibraryState,
  type NewNode,
  type PlacementMove,
  type PlacementRect,
} from "../model/library";
import type { Crop, Rect } from "../model/space";
import type { ThumbMode } from "../model/thumbnailMode";
import { useAssetStore } from "./assets";
import { useImagePicker } from "./imagePicker";
import {
  EMPTY_HISTORY,
  reconcile,
  recordAction,
  stepBack,
  stepForward,
  stepsTo,
  type History,
} from "../model/history";
import { noticeKindFor } from "../model/notices";
import {
  applyTagEdits,
  emptyTags,
  tagsFromSnapshot,
  type TagState,
} from "../model/tags";
import { pushEvent } from "./feed";

type LibraryStore = {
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
  createContent: (
    parent: Id,
    kind: "text" | "drawing",
    title: string,
    data: string,
    rect: Rect,
  ) => Promise<Id | null>;
  /** Replaces a text's or drawing's content and style. */
  setData: (object: Id, data: string) => Promise<void>;
  restack: (placements: Id[], toFront: boolean) => Promise<void>;
  convertToSpace: (placement: Id) => Promise<void>;
  chooseCover: (object: Id) => Promise<void>;
  clearCover: (object: Id) => Promise<void>;
  rename: (object: Id, title: string) => Promise<void>;
  /** Renames several objects as one undo step. */
  renameMany: (items: { object: Id; title: string }[]) => Promise<void>;
  /** A hex color, or null for the default look. */
  setBackground: (object: Id, color: string | null) => Promise<void>;
  setBorder: (object: Id, color: string | null) => Promise<void>;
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
  jumpTo: (target: number) => Promise<void>;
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

let chain: Promise<unknown> = Promise.resolve();

/** Runs tasks one after another, so results apply in the order the actions were sent. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = chain.then(task);
  chain = next.catch(() => undefined);
  return next;
}

let pendingNote: string | null = null;
let historySeq = 0;

/**
 * Words the notice of the very next action as `note`, instead of the label Rust gave it.
 * Call it right before the store action, with nothing awaited in between.
 */
export function noteNext(note: string) {
  pendingNote = note;
  queueMicrotask(() => {
    if (pendingNote === note) pendingNote = null;
  });
}

type RunOptions = {
  /** What the call is. Undo and redo move along the history instead of adding to it. */
  kind?: "do" | "undo" | "redo";
  /** Words for the notice, instead of Rust's label. */
  note?: string;
  /** Skips the notice, for a call that is one step of a longer jump. */
  quiet?: boolean;
};

export const useLibraryStore = create<LibraryStore>()((set, get) => {
  async function fetchSnapshot(keepError = false) {
    try {
      const snapshot = await ipc.loadSnapshot();
      set((state) => ({
        ready: true,
        library: fromSnapshot(snapshot),
        canUndo: snapshot.canUndo,
        canRedo: snapshot.canRedo,
        history: reconcile(state.history, snapshot.canUndo, snapshot.canRedo),
        tags: tagsFromSnapshot(snapshot),
        error: keepError ? state.error : null,
      }));
    } catch (error) {
      set({ error: String(error) });
    }
  }

  function describe(applied: Applied, prefix: string): string {
    if (!prefix && applied.label === "Import images") {
      const count = createdPlacementIds(applied).length;
      return `Imported ${count} image${count === 1 ? "" : "s"}`;
    }
    return prefix + applied.label;
  }

  function run(
    call: () => Promise<Applied | null>,
    options: RunOptions = {},
  ): Promise<Applied | null> {
    // Taken now, before anything is awaited, so it belongs to the action that asked for it
    const note = options.note ?? pendingNote;
    pendingNote = null;
    const kind = options.kind ?? "do";
    return enqueue(async () => {
      const applied = await call().catch((error) => {
        set({ error: String(error) }); // Rust refused it and changed nothing
        pushEvent(String(error), "error");
        return null;
      });
      if (!applied) return null;
      const prefix =
        kind === "undo" ? "Undo: " : kind === "redo" ? "Redo: " : "";
      const label = note ?? describe(applied, prefix);
      try {
        set((state) => {
          let history = state.history;
          if (kind === "undo") history = stepBack(history);
          else if (kind === "redo") history = stepForward(history);
          else if (applied.edits.length > 0) {
            history = recordAction(history, { id: ++historySeq, label });
          }
          return {
            library: applyEdits(state.library, applied.edits),
            tags: applyTagEdits(state.tags, applied.edits),
            canUndo: applied.canUndo,
            canRedo: applied.canRedo,
            history: reconcile(history, applied.canUndo, applied.canRedo),
            error: null,
          };
        });
      } catch (error) {
        set({ error: String(error) });
        await fetchSnapshot(true); // out of sync: take Rust's version
      }
      if (applied.edits.length > 0) {
        void announceLibraryChanged(WINDOW_LABEL).catch(() => undefined);
      }
      if (applied.edits.length > 0 && !options.quiet) {
        pushEvent(label, "info", noticeKindFor(label, "organize"));
      }
      return applied;
    });
  }

  /** After a permanent delete, forgets the images that went with it. */
  async function purge(call: () => Promise<Applied>) {
    await run(call);
    await useAssetStore
      .getState()
      .sync()
      .catch((error) => console.warn("Could not refresh images", error));
  }

  return {
    ready: false,
    library: emptyLibrary(),
    canUndo: false,
    canRedo: false,
    history: EMPTY_HISTORY,
    tags: emptyTags(),
    error: null,
    load: () => enqueue(() => fetchSnapshot()),
    seed: (nodes) =>
      enqueue(async () => {
        try {
          const snapshot = await ipc.seedSample(nodes);
          set({
            ready: true,
            library: fromSnapshot(snapshot),
            canUndo: snapshot.canUndo,
            canRedo: snapshot.canRedo,
            tags: tagsFromSnapshot(snapshot),
            error: null,
          });
        } catch (error) {
          set({ error: String(error) });
        }
      }),
    createProject: async (title) => {
      const applied = await run(() => ipc.createProject(title));
      return applied && createdObjectId(applied);
    },
    deleteProject: async (project) => {
      await purge(() => ipc.deleteProject(project));
    },
    importProject: async (path) => {
      const applied = await run(async () => {
        const result = await projectIpc.importProject(path);
        // Its images first, so they can be drawn the moment the project appears.
        // `load` adds the new image records; `sync` only drops ones that are gone.
        await useAssetStore
          .getState()
          .load()
          .catch((error) => console.warn("Could not refresh images", error));
        return result;
      });
      return applied && createdObjectId(applied);
    },
    createSpace: async (parent, title, rect) => {
      const applied = await run(() => ipc.createSpace(parent, title, rect));
      return applied && createdObjectId(applied);
    },
    createImage: async (parent, title, assetId, rect) => {
      const applied = await run(() =>
        ipc.createImage(parent, title, assetId, rect),
      );
      return applied && createdObjectId(applied);
    },
    importImages: async (parent, paths, at, size, onProgress, onPlaced) => {
      let failed: string[] = [];
      const applied = await run(async () => {
        const result = await importImages(
          parent,
          paths,
          at,
          size,
          onProgress,
        ).catch((error) => {
          failed = [String(error)];
          throw error;
        });
        // Assets first, so the new placements can be drawn at once
        useAssetStore.getState().add(result.assets);
        failed = result.failed;
        return result.applied;
      });
      if (applied) onPlaced?.(createdPlacementIds(applied));
      return failed;
    },
    importUrl: async (parent, url, at, size, onPlaced) => {
      let failed: string[] = [];
      const applied = await run(async () => {
        const result = await importUrlIpc(parent, url, at, size).catch(
          (error) => {
            failed = [String(error)];
            throw error;
          },
        );
        useAssetStore.getState().add(result.assets);
        failed = result.failed;
        return result.applied;
      });
      if (applied) onPlaced?.(createdPlacementIds(applied));
      return failed;
    },
    createContent: async (parent, kind, title, data, rect) => {
      const applied = await run(() =>
        ipc.createContent(parent, kind, title, data, rect),
      );
      return applied ? (createdPlacementIds(applied)[0] ?? null) : null;
    },
    setData: async (object, data) => {
      await run(() => ipc.setObjectData(object, data));
    },
    restack: async (placements, toFront) => {
      await run(() => ipc.restackPlacements(placements, toFront));
    },
    convertToSpace: async (placement) => {
      await run(() => ipc.convertToSpace(placement));
    },
    chooseCover: async (object) => {
      const picked = await useImagePicker
        .getState()
        .ask({ multiple: false, selected: [] });
      const assetId = picked?.[0];
      if (assetId) await run(() => setCover(object, assetId));
    },
    clearCover: async (object) => {
      await run(() => clearCover(object));
    },
    rename: async (object, title) => {
      await run(() => ipc.renameObject(object, title));
    },
    renameMany: async (items) => {
      if (items.length === 0) return;
      await run(() => ipc.renameObjects(items), {
        note: `Renamed ${items.length} item${items.length === 1 ? "" : "s"}`,
      });
    },
    setBackground: async (object, color) => {
      await run(() => ipc.setObjectBackground(object, color));
    },
    setBorder: async (object, color) => {
      await run(() => ipc.setObjectBorder(object, color));
    },
    setHideInTree: async (object, hide) => {
      await run(() => ipc.setHideInTree(object, hide));
    },
    setThumbnail: async (object, mode, items) => {
      await run(() => ipc.setThumbnail(object, mode, items));
    },
    setRect: async (placement, rect) => {
      await run(() => ipc.setPlacementRect(placement, rect));
    },
    setRects: async (changes) => {
      await run(() => ipc.setPlacementRects(changes));
    },
    deleteItem: async (placement) => {
      await run(() => ipc.deletePlacement(placement));
    },
    deleteItems: async (placements) => {
      await run(() => ipc.deletePlacements(placements));
    },
    copyItems: async (copies) => {
      const applied = await run(() => organizeIpc.copyPlacements(copies));
      return applied ? createdPlacementIds(applied) : [];
    },
    linkItems: async (links) => {
      const applied = await run(() => organizeIpc.linkPlacements(links));
      return applied ? createdPlacementIds(applied) : [];
    },
    restoreFromTrash: async (placements, space) => {
      await run(() => organizeIpc.restoreFromTrash(placements, space));
    },
    deleteForever: async (placements) => {
      await purge(() => organizeIpc.deleteForever(placements));
    },
    emptyTrash: async () => {
      await purge(() => organizeIpc.emptyTrash());
    },
    dissolveSpace: async (placement) => {
      await run(() => ipc.dissolveSpace(placement));
    },
    setRotation: async (placement, degrees) => {
      await run(() => ipc.setPlacementRotation(placement, degrees));
    },
    setCrop: async (placement, crop) => {
      await run(() => ipc.setPlacementCrop(placement, crop));
    },
    moveToNewSpace: async (placements, title) => {
      const applied = await run(() => ipc.moveToNewSpace(placements, title));
      return applied && createdObjectId(applied);
    },
    moveItems: async (moves) => {
      await run(() => ipc.movePlacements(moves));
    },
    group: async (placements) => {
      await run(() => ipc.groupPlacements(placements));
    },
    stack: async (changes) => {
      await run(() => ipc.stackPlacements(changes));
    },
    ungroup: async (placements) => {
      await run(() => ipc.ungroupPlacements(placements));
    },
    addTag: async (name, objects) => {
      await run(() => ipc.addTag(name, objects));
    },
    removeTag: async (tag, objects) => {
      await run(() => ipc.removeTag(tag, objects));
    },
    renameTag: async (tag, name) => {
      await run(() => ipc.renameTag(tag, name));
    },
    createTag: async (name) => {
      await run(() => ipc.createTag(name));
    },
    deleteTag: async (tag) => {
      await run(() => ipc.deleteTag(tag));
    },
    undo: async () => {
      await run(() => ipc.undo(), { kind: "undo" });
    },
    redo: async () => {
      await run(() => ipc.redo(), { kind: "redo" });
    },
    jumpTo: async (target) => {
      const steps = stepsTo(get().history, target);
      if (steps === 0) return;
      const kind = steps < 0 ? "undo" : "redo";
      let done = 0;
      for (let i = 0; i < Math.abs(steps); i++) {
        const applied = await run(
          () => (kind === "undo" ? ipc.undo() : ipc.redo()),
          { kind, quiet: true },
        );
        if (!applied) break;
        done++;
      }
      if (done > 0) {
        pushEvent(
          `${kind === "undo" ? "Undid" : "Redid"} ${done} step${done === 1 ? "" : "s"}`,
        );
      }
    },
    backUpNow: () =>
      enqueue(async () => {
        try {
          const path = await backupIpc.backupNow();
          pushEvent("Auto-save created");
          return path;
        } catch (error) {
          set({ error: String(error) });
          pushEvent(String(error), "error");
          return null;
        }
      }),
    exportLibrary: () =>
      enqueue(async () => {
        try {
          const path = await backupIpc.exportLibrary();
          if (path) pushEvent("Backup saved");
          return path;
        } catch (error) {
          set({ error: String(error) });
          pushEvent(String(error), "error");
          return null;
        }
      }),
    restoreLibrary: (path) =>
      enqueue(async () => {
        try {
          const snapshot = await backupIpc.restoreBackup(path);
          if (!snapshot) return false;
          await useAssetStore.getState().load();
          set({
            ready: true,
            library: fromSnapshot(snapshot),
            canUndo: snapshot.canUndo,
            canRedo: snapshot.canRedo,
            history: EMPTY_HISTORY,
            tags: tagsFromSnapshot(snapshot),
            error: null,
          });
          pushEvent("Library restored");
          return true;
        } catch (error) {
          set({ error: String(error) });
          pushEvent(String(error), "error");
          return false;
        }
      }),
  };
});
