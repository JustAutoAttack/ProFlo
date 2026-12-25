import { useCallback, useEffect, type RefObject } from "react";
import {
  expandDrop,
  onFilesDropped,
  pickFolder,
  pickImages,
  scanFolder,
  stageDrop,
} from "@/ipc/assets";
import type { SpaceStore } from "@/domain/canvas/space";
import { useImportUiStore } from "@/stores/ui/importUi";
import { useConfirmStore } from "@/stores/ui/confirm";
import { useUrlImportStore } from "@/stores/ui/urlImport";
import { useLibraryStore } from "@/stores/library/library";
import { pushEvent } from "@/stores/ui/feed";
import { useSelectionStore } from "@/stores/canvas/selection";
import { screenToWorld, type Point } from "@/engine/camera/camera";
import { currentSpace, validPath, type Nav } from "@/engine/camera/nav";
import type { Size } from "@/engine/camera/rebase";
import { hitItem } from "@/engine/geometry/items";
import { cursor } from "@/stores/canvas/cursor";
import { useAssetStore } from "@/stores/library/assets";
import { folderOf, isWithin } from "@/domain/content/folders";
import { useContentFolderStore } from "@/stores/library/contentFolders";
import { localPoint } from "@/engine/viewport/localPoint";
import { isDocumentName } from "@/domain/content/documents";
import { settleNew } from "@/engine/viewport/settleNew";
import { unturnPoint } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { CONTENT_DRAG, FOLDER_DRAG } from "./contentDrag";
import { droppedFolders, readFolders } from "./droppedFolders";
import { setImagePaste } from "./imagePaste";

const VIEW_SHARE = 0.25; // an imported image's longest side, as a share of the view

type Target = { parent: string | number; at: Point; size: number };

/** A long list of failures would swamp the notice, so only the first few are shown. */
function summarize(failed: string[]): string {
  const shown = failed.slice(0, 3).join(" · ");
  return failed.length > 3 ? `${shown} · and ${failed.length - 3} more` : shown;
}

function setNotice(message: string | null) {
  if (message) pushEvent(message, "error");
}

/** Selects what was just imported, if it landed in the space being viewed. */
function selectImported(canvasId: string, parent: Target["parent"], placements: number[]) {
  void settleNew(canvasId, placements);
  const selection = useSelectionStore.getState();
  if (placements.length === 0 || selection.space !== Number(parent)) return;
  selection.setSelected(placements.map(String));
}

export function useImageImport(
  store: SpaceStore,
  element: RefObject<HTMLDivElement | null>,
  navRef: RefObject<Nav>,
  sizeRef: RefObject<Size>,
  canvasId: string,
) {
  const resolveTarget = useCallback(
    (screen: Point, intoFrames: boolean): Target => {
      const { path, camera } = navRef.current;
      const space = currentSpace(store, validPath(store, path));
      let parent = space.id;
      let at = screenToWorld(camera, screen);
      let size = (sizeRef.current.width / camera.zoom) * VIEW_SHARE;

      // Dropping onto a space frame places the images inside it
      const hit = intoFrames ? hitItem(space.items, at, camera.zoom) : null;
      if (hit?.kind === "space") {
        const { bounds, id } = store.spaces[hit.spaceId];
        parent = id;
        at = {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
        };
        size = bounds.width * VIEW_SHARE;
      }
      return { parent, at, size };
    },
    [store, navRef, sizeRef],
  );

  const run = useCallback(async (paths: string[], target: Target) => {
    if (paths.length === 0) return;
    const ui = useImportUiStore.getState();
    ui.setProgress({ done: 0, total: paths.length });
    const failed = await useLibraryStore.getState().importImages(
      Number(target.parent),
      paths,
      target.at,
      target.size,
      (done, total) => ui.setProgress({ done, total }),
      (placements) => selectImported(canvasId, target.parent, placements),
    );
    ui.setProgress(null);
    setNotice(failed.length > 0 ? summarize(failed) : null);
  }, []);

  /** Where pasted images go: at the pointer if it is over this space, else the view's center. */
  const pasteTarget = useCallback((): Target => {
    const { path, camera } = navRef.current;
    const space = currentSpace(store, validPath(store, path));
    const { width, height } = sizeRef.current;
    const pointer = cursor.space === Number(space.id) ? cursor.world : null;
    const at =
      pointer ?? screenToWorld(camera, { x: width / 2, y: height / 2 });
    return { parent: space.id, at, size: (width / camera.zoom) * VIEW_SHARE };
  }, [store, navRef, sizeRef]);

  useEffect(
    () => setImagePaste(canvasId, (paths) => run(paths, pasteTarget())),
    [canvasId, run, pasteTarget],
  );

  /** Dropped files import at once. A dropped folder is only imported after it is confirmed. */
  const importDrop = useCallback(
    async (paths: string[], screen: Point) => {
      const target = resolveTarget(screen, true);
      const drop = await expandDrop(paths).catch(() => null);
      if (!drop || drop.folders.length === 0) {
        void run(drop ? drop.files : paths, target);
        return;
      }
      const inFolders = drop.folders.flatMap((folder) => folder.paths);
      const all = [...drop.files, ...inFolders];
      if (all.length === 0) {
        setNotice("The dropped folder has no images to import.");
        return;
      }
      const names = drop.folders.map((folder) => `“${folder.name}”`).join(", ");
      const extra =
        drop.files.length > 0
          ? `, plus ${drop.files.length} dropped file${drop.files.length === 1 ? "" : "s"}`
          : "";
      useConfirmStore.getState().ask({
        title:
          drop.folders.length === 1
            ? "Import from this folder?"
            : "Import from these folders?",
        description: `${names}: ${inFolders.length} image${inFolders.length === 1 ? "" : "s"}${extra}. Images inside subfolders are not included.`,
        confirmLabel: `Import ${all.length}`,
        onConfirm: () => void run(all, target),
      });
    },
    [run, resolveTarget],
  );

  const pickFilesAt = useCallback(
    async (screen: Point) => {
      const target = resolveTarget(screen, false);
      await run(await pickImages(), target);
    },
    [resolveTarget, run],
  );

  /** A folder is only imported after it is confirmed. */
  const pickFolderAt = useCallback(
    async (screen: Point) => {
      const target = resolveTarget(screen, false);
      const chosen = await pickFolder();
      if (!chosen) return;
      try {
        const scan = await scanFolder(chosen);
        if (scan.paths.length === 0) {
          setNotice(`“${scan.name}” has no images to import.`);
          return;
        }
        const count = scan.paths.length;
        useConfirmStore.getState().ask({
          title: "Import from this folder?",
          description: `“${scan.name}” has ${count} image${count === 1 ? "" : "s"}. Images inside its subfolders are not included.`,
          confirmLabel: `Import ${count}`,
          onConfirm: () => void run(scan.paths, target),
        });
      } catch (error) {
        setNotice(String(error));
      }
    },
    [resolveTarget, run],
  );

  // Native drops. Only fires when the window has dragDropEnabled on.
  useEffect(
    () =>
      onFilesDropped((paths, at) => {
        if (!element.current) return;
        const bounds = element.current.getBoundingClientRect();
        const x = at.x - bounds.left;
        const y = at.y - bounds.top;
        if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) return;
        const inCanvas = unturnPoint(turnOf(canvasId), bounds, { x, y });
        void importDrop(paths, inCanvas);
      }),
    [element, importDrop, canvasId],
  );

  const importUrl = useCallback(
    async (input: string, screen: Point) => {
      const urls = input
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const target = resolveTarget(screen, true);
      const ui = useImportUiStore.getState();
      const columns = Math.ceil(Math.sqrt(urls.length));
      const cell = target.size * 1.05;
      const failed: string[] = [];
      const placed: number[] = [];
      for (const [i, url] of urls.entries()) {
        ui.setProgress({ done: i, total: urls.length });
        const at = {
          x: target.at.x + (i % columns) * cell,
          y: target.at.y + Math.floor(i / columns) * cell,
        };
        failed.push(
          ...(await useLibraryStore
            .getState()
            .importUrl(Number(target.parent), url, at, target.size, (ids) =>
              placed.push(...ids),
            )),
        );
      }
      ui.setProgress(null);
      selectImported(canvasId, target.parent, placed);
      setNotice(failed.length > 0 ? summarize(failed) : null);
    },
    [resolveTarget],
  );

  /**
   * Files dropped through the web view. These carry no paths, so each image's bytes go to Rust,
   * which keeps them in a temp file under their own name. They then take the same path as any
   * other file, so the title is the name the file had. Items that are not images are skipped.
   */
  const importFiles = useCallback(
    async (files: File[], screen: Point) => {
      const images = files.filter(
        (file) => file.type.startsWith("image/") || isDocumentName(file.name),
      );
      const skipped = files.length - images.length;
      if (images.length === 0) {
        setNotice(
          skipped > 0
            ? "Nothing to import: dropped items must be image files. Use Import images from > Folder… for folders."
            : null,
        );
        return;
      }
      // The view can move while the bytes are handed over, so the target is fixed now
      const target = resolveTarget(screen, true);
      const ui = useImportUiStore.getState();
      ui.setProgress({ done: 0, total: images.length });
      const paths: string[] = [];
      const unreadable: string[] = [];
      for (const [i, file] of images.entries()) {
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          paths.push(await stageDrop(file.name, bytes));
        } catch {
          unreadable.push(file.name);
        }
        ui.setProgress({ done: i + 1, total: images.length });
      }
      ui.setProgress(null);
      if (unreadable.length > 0) {
        setNotice(`Could not read ${summarize(unreadable)}`);
      }
      if (skipped > 0) {
        setNotice(
          `${skipped} dropped item${skipped === 1 ? " was" : "s were"} not an image and was skipped.`,
        );
      }
      void run(paths, target);
    },
    [run, resolveTarget],
  );

  const askUrl = useCallback(
    (screen: Point) => {
      useUrlImportStore.getState().ask((url) => void importUrl(url, screen));
    },
    [importUrl],
  );

  /** Places content that is already imported, at the pointer or inside the frame under it. */
  const placeContent = useCallback(
    async (assetId: string, screen: Point) => {
      const asset = useAssetStore.getState().assets[assetId];
      if (!asset) return;
      const { parent, at, size } = resolveTarget(screen, true);
      const scale = size / Math.max(asset.width, asset.height);
      const width = asset.width * scale;
      const height = asset.height * scale;
      const object = await useLibraryStore
        .getState()
        .createImage(Number(parent), asset.name, asset.id, {
          x: at.x - width / 2,
          y: at.y - height / 2,
          width,
          height,
        });
      if (object === null) return;
      const placed = Object.values(
        useLibraryStore.getState().library.placements,
      ).find((placement) => placement.object === object);
      if (placed) selectImported(canvasId, parent, [placed.id]);
    },
    [resolveTarget],
  );

  /** Several library items go in as one block and one undo step. */
  const placeMany = useCallback(
    async (ids: string[], screen: Point) => {
      const { parent, at, size } = resolveTarget(screen, true);
      await useLibraryStore
        .getState()
        .placeContent(Number(parent), ids, at, size, (placements) =>
          selectImported(canvasId, parent, placements),
        );
    },
    [resolveTarget],
  );

  // Files and images dragged in through the web view. Files have no path here, and images
  // dragged from a web page carry an address instead of a file.
  useEffect(() => {
    const node = element.current;
    if (!node) return;

    function addressOf(event: DragEvent): string | null {
      const data = event.dataTransfer;
      if (!data || data.files.length > 0) return null;
      const html = data.getData("text/html");
      const src = /<img[^>]+src=["']([^"']+)["']/i.exec(html)?.[1];
      const list = data
        .getData("text/uri-list")
        .split("\n")
        .find((line) => line && !line.startsWith("#"));
      const url = (src || list || data.getData("text/plain") || "").trim();
      return /^(https?:\/\/|data:image\/)/i.test(url) ? url : null;
    }

    function onDragOver(event: DragEvent) {
      const types = Array.from(event.dataTransfer?.types ?? []);
      if (types.includes(CONTENT_DRAG) || types.includes(FOLDER_DRAG)) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        return;
      }
      // Without preventDefault here the browser never sends a drop, and may open the file
      if (types.includes("Files")) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        return;
      }
      if (
        types.some((t) =>
          ["text/uri-list", "text/html", "text/plain"].includes(t),
        )
      ) {
        event.preventDefault();
      }
    }

    function onDrop(event: DragEvent) {
      if (!node) return;
      const screen = localPoint(canvasId, node.getBoundingClientRect(), event);
      const folder = event.dataTransfer?.getData(FOLDER_DRAG);
      let content = event.dataTransfer?.getData(CONTENT_DRAG);
      if (folder) {
        // Everything in the folder and its subfolders
        const { tree } = useContentFolderStore.getState();
        content = Object.keys(useAssetStore.getState().assets)
          .filter((id) => isWithin(tree, folderOf(tree, id), folder))
          .join("\n");
        if (!content) {
          event.preventDefault();
          setNotice("That folder has no images.");
          return;
        }
      }
      if (content) {
        event.preventDefault();
        const { assets } = useAssetStore.getState();
        const ids = content.split("\n").filter((id) => !assets[id]?.missing);
        if (ids.length === 0) return;
        if (ids.length === 1) void placeContent(ids[0], screen);
        else void placeMany(ids, screen);
        return;
      }
      const dropped = droppedFolders(event.dataTransfer);
      if (dropped) {
        event.preventDefault();
        // As with choosing a folder, subfolders are left out and the count is confirmed
        void readFolders(dropped.folders, false)
          .then((folders) => {
            const all = [
              ...dropped.files,
              ...folders.flatMap((entry) => entry.files),
            ];
            if (all.length === 0) {
              setNotice("The dropped folder has no images to import.");
              return;
            }
            useConfirmStore.getState().ask({
              title: "Import from this folder?",
              description: `${all.length} image${all.length === 1 ? "" : "s"}. Images inside subfolders are not included.`,
              confirmLabel: `Import ${all.length}`,
              onConfirm: () => void importFiles(all, screen),
            });
          })
          .catch((error) => setNotice(String(error)));
        return;
      }
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length > 0) {
        event.preventDefault();
        void importFiles(files, screen);
        return;
      }
      const url = addressOf(event);
      if (!url) return;
      event.preventDefault();
      void importUrl(url, screen);
    }

    node.addEventListener("dragover", onDragOver);
    node.addEventListener("drop", onDrop);
    return () => {
      node.removeEventListener("dragover", onDragOver);
      node.removeEventListener("drop", onDrop);
    };
  }, [
    element,
    importUrl,
    importFiles,
    placeContent,
    placeMany,
    canvasId,
  ]);

  return {
    pickFilesAt,
    pickFolderAt,
    askUrl,
  };
}
