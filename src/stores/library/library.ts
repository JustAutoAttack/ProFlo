import type { Id } from "@/domain/library/library";
import { create } from "zustand";
import {
  clearCover,
  importImages,
  importUrl as importUrlIpc,
  setCover,
  placeContent,
} from "@/ipc/assets";
import * as backupIpc from "@/ipc/backup";
import * as ipc from "@/ipc/library";
import * as organizeIpc from "@/ipc/organize";
import * as projectIpc from "@/ipc/project";
import { EMPTY_HISTORY, stepsTo } from "@/domain/library/history";
import {
  createdObjectId,
  createdPlacementIds,
  emptyLibrary,
  fromSnapshot,
} from "@/domain/library/library";
import { emptyTags, tagsFromSnapshot } from "@/domain/library/tags";
import { useContentFolderStore } from "./contentFolders";
import { useAssetStore } from "./assets";
import { useSelectionStore } from "@/stores/canvas/selection";
import { pushEvent } from "@/stores/ui/feed";
import { useImagePicker } from "@/stores/ui/imagePicker";
import { enqueue } from "./libraryQueue";
import { createRunner } from "./libraryRunner";
import type { LibraryStore } from "./libraryTypes";

// Same names as before the split, so no importer changes.
export { noteNext } from "./libraryQueue";

export const useLibraryStore = create<LibraryStore>()((set, get) => {
  const { fetchSnapshot, run, purge } = createRunner(set);

  /** Selects the frame of a space that an action has just made. */
  function selectNewSpace(created: Id[]) {
    const { placements, objects } = get().library;
    const frame = created.find(
      (id) => objects[placements[id]?.object]?.kind === "space",
    );
    if (frame !== undefined) {
      useSelectionStore.getState().setSelected([String(frame)]);
    }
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
    placeContent: async (parent, ids, at, size, onPlaced) => {
      const applied = await run(() => placeContent(parent, ids, at, size));
      if (applied) onPlaced?.(createdPlacementIds(applied));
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
      const applied = await run(() => ipc.convertToSpace(placement));
      if (applied) selectNewSpace(createdPlacementIds(applied));
    },
    replaceImage: async (object) => {
      const current = get().library.objects[object];
      if (current?.kind !== "image") return;
      const picked = await useImagePicker
        .getState()
        .ask({ multiple: false, selected: [current.assetId] });
      const assetId = picked?.[0];
      if (assetId) await run(() => ipc.replaceImage(object, assetId));
    },
    convertToProject: async (placement) => {
      const applied = await run(() => ipc.convertToProject(placement));
      if (applied) useSelectionStore.getState().setSelected([]);
    },
    reorderItems: async (moves, above) => {
      await run(() => ipc.reorderPlacements(moves, above));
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
    setGrid: async (object, color) => {
      await run(() => ipc.setObjectGrid(object, color));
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
    makeOriginal: async (placements) => {
      await run(() => organizeIpc.makeOriginal(placements));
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
    settle: async (changes) => {
      await run(() => ipc.settlePlacements(changes));
    },
    setRotation: async (placement, degrees) => {
      await run(() => ipc.setPlacementRotation(placement, degrees));
    },
    setCrop: async (placement, crop) => {
      await run(() => ipc.setPlacementCrop(placement, crop));
    },
    moveToNewSpace: async (placements, title) => {
      const applied = await run(() => ipc.moveToNewSpace(placements, title));
      if (applied) selectNewSpace(createdPlacementIds(applied));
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
          await useContentFolderStore.getState().load(true);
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
