import { invoke, Channel, convertFileSrc } from ".";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { Applied, Id } from "@/domain/library/library";
import type { ImageAsset } from "@/domain/canvas/space";

type AssetInfo = Omit<ImageAsset, "url"> & { path: string; stamp?: string };

// The stamp changes the address when a live file changes, so nothing shows a stale copy
const toAsset = ({ path, stamp, ...rest }: AssetInfo): ImageAsset => ({
  ...rest,
  url: stamp ? `${convertFileSrc(path)}?v=${stamp}` : convertFileSrc(path),
});

export async function listAssets(): Promise<ImageAsset[]> {
  return (await invoke<AssetInfo[]>("list_assets")).map(toAsset);
}

export function readDocument(assetId: string): Promise<string> {
  return invoke<string>("read_document", { assetId });
}

export function pickImages(): Promise<string[]> {
  return invoke<string[]>("pick_images");
}

export async function importImages(
  parent: Id,
  paths: string[],
  at: { x: number; y: number },
  size: number,
  onProgress?: (done: number, total: number) => void,
) {
  const progress = new Channel<{ done: number; total: number }>();
  progress.onmessage = ({ done, total }) => onProgress?.(done, total);
  const result = await invoke<{
    applied: Applied | null;
    assets: AssetInfo[];
    failed: string[];
  }>("import_images", { parent, paths, at, size, progress });
  return { ...result, assets: result.assets.map(toAsset) };
}

/** Reports files dropped on the window, in CSS pixels. Returns a stop function. */
export function onFilesDropped(
  handler: (paths: string[], at: { x: number; y: number }) => void,
): () => void {
  const listening = getCurrentWebview().onDragDropEvent(({ payload }) => {
    if (payload.type !== "drop") return;
    const ratio = window.devicePixelRatio || 1;
    const { x, y } = payload.position;
    handler(payload.paths, { x: x / ratio, y: y / ratio });
  });
  return () => void listening.then((stop) => stop());
}

/** Adds picked files to the library without placing them on a canvas. */
export async function addLibraryImages() {
  const result = await invoke<{ assets: AssetInfo[]; failed: string[] }>(
    "add_library_images",
  );
  return { ...result, assets: result.assets.map(toAsset) };
}

/** Uses an image from the library as an object's picture. */
export function setCover(object: Id, assetId: string): Promise<Applied> {
  return invoke<Applied>("set_cover", { object, assetId });
}

export function clearCover(object: Id): Promise<Applied> {
  return invoke<Applied>("clear_cover", { object });
}

/** Resolves to null if the dialog was cancelled. */
export function pickFolder(): Promise<string | null> {
  return invoke<string | null>("pick_folder");
}

/** The images directly inside a folder, not its subfolders. */
export function scanFolder(path: string) {
  return invoke<{ name: string; paths: string[] }>("scan_folder", { path });
}

/** A smaller copy of an image, made in Rust and cached on disk. Resolves to a URL. */
export async function imageVariant(
  assetId: string,
  width: number,
): Promise<string> {
  return convertFileSrc(
    await invoke<string>("image_variant", { assetId, width }),
  );
}

/** Splits dropped paths into files and folders. */
export function expandDrop(paths: string[]) {
  return invoke<{
    files: string[];
    folders: { name: string; paths: string[] }[];
  }>("expand_drop", { paths });
}

/**
 * Hands a dropped file's bytes to Rust, which keeps them in a temp file under the original
 * name. Resolves to that file's path, ready for importImages.
 */
export function stageDrop(name: string, bytes: Uint8Array): Promise<string> {
  return invoke<string>("stage_drop", bytes, {
    headers: { "x-file-name": encodeURIComponent(name) },
  });
}

/** Downloads an image from a web address and places it. */
export async function importUrl(
  parent: Id,
  url: string,
  at: { x: number; y: number },
  size: number,
) {
  const result = await invoke<{
    applied: Applied | null;
    assets: AssetInfo[];
    failed: string[];
  }>("import_url", { parent, url, at, size });
  return { ...result, assets: result.assets.map(toAsset) };
}

/** Image files or a copied picture on the system clipboard, as paths for importImages. */
export function readClipboardImages(): Promise<string[]> {
  return invoke<string[]>("read_clipboard_images");
}

export function clearSystemClipboard(): Promise<void> {
  return invoke<void>("clear_clipboard");
}

export async function renameContent(id: string, name: string) {
  return toAsset(await invoke<AssetInfo>("rename_content", { id, name }));
}

/** Asks for the new file. Resolves to null if the dialog was cancelled. */
export async function relinkContent(id: string) {
  const info = await invoke<AssetInfo | null>("relink_content", { id });
  return info && toAsset(info);
}

/**
 * Asks for a folder and searches it for the missing files of these items. Resolves to null
 * if the dialog was cancelled.
 */
export async function relinkFromFolder(ids: string[]) {
  const result = await invoke<{
    assets: AssetInfo[];
    notFound: string[];
    failed: string[];
  } | null>("relink_from_folder", { ids });
  return result && { ...result, assets: result.assets.map(toAsset) };
}

export async function makeClone(id: string) {
  return toAsset(await invoke<AssetInfo>("make_clone", { id }));
}

export async function convertToClone(id: string) {
  return toAsset(await invoke<AssetInfo>("convert_to_clone", { id }));
}

/** Removes what nothing uses. Resolves to the ids that went. */
export function removeContent(ids: string[]): Promise<string[]> {
  return invoke<string[]>("remove_content", { ids });
}

/** The images in a folder and its subfolders, grouped by folder. */
export function scanFolderTree(path: string) {
  return invoke<{ path: string[]; files: string[] }[]>("scan_folder_tree", {
    path,
  });
}

export async function addLibraryPaths(paths: string[]) {
  const result = await invoke<{ assets: AssetInfo[]; failed: string[] }>(
    "add_library_paths",
    { paths },
  );
  return { ...result, assets: result.assets.map(toAsset) };
}

/** Places several library items as one undo step. */
export async function placeContent(
  parent: Id,
  ids: string[],
  at: { x: number; y: number },
  size: number,
): Promise<Applied | null> {
  const result = await invoke<{ applied: Applied | null }>("place_content", {
    parent,
    ids,
    at,
    size,
  });
  return result.applied;
}
