import { isDocumentName } from "@/domain/content/documents";
import {
  childFolders,
  createFolder,
  folderOf,
  moveItems,
  renameFolder,
  replaceItem,
} from "@/domain/content/folders";
import {
  readFolders,
  type DroppedFolder,
} from "@/engine/viewport/import/droppedFolders";
import {
  addLibraryImages,
  addLibraryPaths,
  pickFolder,
  scanFolderTree,
  stageDrop,
  convertToClone,
  makeClone,
  relinkContent,
  relinkFromFolder,
  removeContent,
  renameContent,
} from "@/ipc/assets";
import { useAssetStore } from "@/stores/library/assets";
import { useContentFolderStore } from "@/stores/library/contentFolders";
import { useLibraryStore } from "@/stores/library/library";
import { useConfirmStore } from "@/stores/ui/confirm";
import { pushEvent } from "@/stores/ui/feed";

const report = (error: unknown) => pushEvent(String(error), "error");

/** Imports into the folder that was open when the button was pressed. */
export async function importInto(folder: string | null) {
  try {
    await useContentFolderStore.getState().load();
    const { assets, failed } = await addLibraryImages();
    useAssetStore.getState().add(assets);
    useContentFolderStore.getState().change((tree) =>
      moveItems(
        tree,
        assets.map((asset) => asset.id),
        folder,
      ),
    );
    failed.forEach(report);
  } catch (error) {
    report(error);
  }
}

/** The folder at this path under `parent`, making any that are not there yet. */
function ensureFolder(parent: string | null, path: string[]) {
  let at = parent;
  for (const name of path) {
    const find = () =>
      childFolders(useContentFolderStore.getState().tree, at).find(
        (folder) => folder.name.toLowerCase() === name.toLowerCase(),
      );
    const folder = find();
    if (!folder) {
      const id = crypto.randomUUID();
      useContentFolderStore
        .getState()
        .change((tree) => renameFolder(createFolder(tree, at, id), id, name));
      at = id;
    } else {
      at = folder.id;
    }
  }
  return at;
}

async function addInto(folder: string | null, paths: string[]) {
  const { assets, failed } = await addLibraryPaths(paths);
  useAssetStore.getState().add(assets);
  useContentFolderStore.getState().change((tree) =>
    moveItems(
      tree,
      assets.map((asset) => asset.id),
      folder,
    ),
  );
  failed.forEach(report);
}

/** Imports a folder from disk as live content, keeping its subfolders. */
export async function importFolderInto(folder: string | null) {
  try {
    await useContentFolderStore.getState().load();
    const chosen = await pickFolder();
    if (!chosen) return;
    const groups = await scanFolderTree(chosen);
    const count = groups.reduce((sum, group) => sum + group.files.length, 0);
    if (count === 0) {
      pushEvent("That folder has no images to import.", "error");
      return;
    }
    useConfirmStore.getState().ask({
      title: "Import this folder?",
      description: `${count} image${count === 1 ? "" : "s"}, including subfolders.`,
      confirmLabel: `Import ${count}`,
      onConfirm: () =>
        void (async () => {
          try {
            for (const group of groups) {
              await addInto(ensureFolder(folder, group.path), group.files);
            }
          } catch (error) {
            report(error);
          }
        })(),
    });
  } catch (error) {
    report(error);
  }
}

/**
 * Imports files and folders dropped from the computer. A drop carries no file paths, so
 * these are copied in as clones.
 */
export async function importDropped(
  folder: string | null,
  files: File[],
  folders: FileSystemDirectoryEntry[],
) {
  try {
    await useContentFolderStore.getState().load();
    const loose: DroppedFolder = {
      path: [],
      files: files.filter(
        (file) => file.type.startsWith("image/") || isDocumentName(file.name),
      ),
    };
    const groups = [loose, ...(await readFolders(folders, true))];
    if (groups.every((group) => group.files.length === 0)) {
      pushEvent("Nothing to import: drop image files or folders.", "error");
      return;
    }
    for (const group of groups) {
      if (group.files.length === 0) continue;
      const paths: string[] = [];
      for (const file of group.files) {
        paths.push(
          await stageDrop(file.name, new Uint8Array(await file.arrayBuffer())),
        );
      }
      await addInto(ensureFolder(folder, group.path), paths);
    }
  } catch (error) {
    report(error);
  }
}

export async function rename(id: string, name: string) {
  try {
    useAssetStore.getState().add([await renameContent(id, name)]);
  } catch (error) {
    report(error);
  }
}

export async function relink(id: string) {
  try {
    const asset = await relinkContent(id);
    if (asset) useAssetStore.getState().add([asset]);
  } catch (error) {
    report(error);
  }
}

export async function findMissing(ids: string[]) {
  try {
    const result = await relinkFromFolder(ids);
    if (!result) return;
    const { assets, notFound, failed } = result;
    useAssetStore.getState().add(assets);
    pushEvent(
      `Relinked ${assets.length} item${assets.length === 1 ? "" : "s"}`,
    );
    if (notFound.length > 0) {
      const names = notFound.slice(0, 3).join(", ");
      const more =
        notFound.length > 3 ? ` and ${notFound.length - 3} more` : "";
      pushEvent(`Not found in that folder: ${names}${more}`, "error");
    }
    failed.forEach(report);
  } catch (error) {
    report(error);
  }
}

/** Returns the clone's id. A new one goes beside the item it came from. */
export async function clone(id: string): Promise<string | null> {
  try {
    const asset = await makeClone(id);
    const isNew = !useAssetStore.getState().assets[asset.id];
    useAssetStore.getState().add([asset]);
    if (isNew) {
      useContentFolderStore
        .getState()
        .change((tree) => moveItems(tree, [asset.id], folderOf(tree, id)));
    } else {
      pushEvent(`A clone of this is already here: ${asset.name}`);
    }
    return asset.id;
  } catch (error) {
    report(error);
    return null;
  }
}

export function askConvert(
  id: string,
  name: string,
  done: (id: string) => void,
) {
  useConfirmStore.getState().ask({
    title: "Convert to clone?",
    description: `“${name}” will be kept inside ProFlo and stop following its file, everywhere it is used. This can’t be undone, and it clears your undo history.`,
    confirmLabel: "Convert",
    onConfirm: () =>
      void (async () => {
        try {
          const asset = await convertToClone(id);
          // The new record has to be known before the canvas is told to use it
          useAssetStore.getState().add([asset]);
          useContentFolderStore
            .getState()
            .change((tree) => replaceItem(tree, id, asset.id));
          await useLibraryStore.getState().load();
          await useAssetStore.getState().sync();
          done(asset.id);
        } catch (error) {
          report(error);
        }
      })(),
  });
}

export function askRemove(ids: string[]) {
  if (ids.length === 0) return;
  const what = ids.length === 1 ? "this item" : `these ${ids.length} items`;
  useConfirmStore.getState().ask({
    title: "Remove from content?",
    description: `Removes ${what} and can’t be undone. Your original files stay where they are; ProFlo’s own copy of a clone is deleted. Anything still in use is kept.`,
    confirmLabel: "Remove",
    destructive: true,
    onConfirm: () =>
      void (async () => {
        try {
          const gone = await removeContent(ids);
          await useAssetStore.getState().sync();
          useContentFolderStore
            .getState()
            .change((tree) => moveItems(tree, gone, null));
          const kept = ids.length - gone.length;
          if (kept > 0) {
            pushEvent(
              `Kept ${kept} still in use on a canvas, in the Trash or in undo history`,
            );
          }
        } catch (error) {
          report(error);
        }
      })(),
  });
}
