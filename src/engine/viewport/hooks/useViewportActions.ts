import type { Rect } from "@/domain/canvas/space";
import { compareIds } from "@/domain/library/library";
import type { Id } from "@/domain/library/library";
import { useCallback } from "react";
import { DEFAULT_TEXT } from "@/domain/canvas/annotations";
import { isLinkPlacement } from "@/domain/library/library";
import { currentSpace, validPath } from "@/engine/camera/nav";
import type { Point } from "@/engine/camera/camera";
import { settleNew } from "@/engine/viewport/settleNew";
import { useBatchRenameStore } from "@/stores/ui/batchRename";
import { useLibraryStore } from "@/stores/library/library";
import { setCanvasTool } from "@/stores/canvas/canvas";
import type { ViewportBase } from "@/engine/viewport/baseTypes";

/** Things the canvas does to the library on the person's behalf: new space, new text, rename. */
export function useViewportActions(base: ViewportBase) {
  const {
    store,
    canvasId,
    navRef,
    sizeRef,
    selectedRef,
    select,
    setMenu,
    setRenaming,
    setEditing,
  } = base;

  const createSpaceAt = useCallback(
    (center: Point, box?: Rect) => {
      const { path, camera } = navRef.current;
      const parent = currentSpace(store, validPath(store, path));
      const width = (sizeRef.current.width / camera.zoom) * 0.08;
      const height = width * 0.7;
      void useLibraryStore
        .getState()
        .createSpace(
          parent.id,
          "New space",
          box ?? {
            x: center.x - width / 2,
            y: center.y - height / 2,
            width,
            height,
          },
        )
        .then(() => {
          // The new space is the last one added to its parent
          const added = Object.values(
            useLibraryStore.getState().library.placements,
          )
            .filter((p) => p.space === parent.id)
            .sort((a, b) => compareIds(b.id, a.id))[0];
          if (added) return settleNew(canvasId, [added.id]);
        });
    },
    [store, canvasId, navRef, sizeRef],
  );

  const startRename = useCallback(
    (object: Id, title: string, x: number, y: number) => {
      setMenu(null);
      setRenaming({ object, title, x, y });
    },
    [setMenu, setRenaming],
  );

  /**
   * One selected item is renamed in place. Several open the batch rename dialog.
   * Nothing selected does nothing, and links are never renamed.
   */
  const renameSelection = useCallback(() => {
    const ids = selectedRef.current;
    if (ids.length === 0) return;

    const { path, camera } = navRef.current;
    const current = currentSpace(store, validPath(store, path));
    const library = useLibraryStore.getState().library;

    const chosen = current.items.filter(
      (entry) => ids.includes(entry.id) && !isLinkPlacement(library, entry.id),
    );

    if (ids.length === 1) {
      const item = chosen[0];
      if (!item) return;
      const placement = library.placements[item.id];
      const object = placement ? library.objects[placement.object] : undefined;
      if (!object) return;
      startRename(
        object.id,
        object.title,
        camera.x + item.home.x * camera.zoom,
        camera.y + item.home.y * camera.zoom,
      );
      return;
    }

    // Reading order, one entry per object
    const seen = new Set<Id>();
    const targets: { object: Id; title: string }[] = [];
    [...chosen]
      .sort((a, b) => a.home.y - b.home.y || a.home.x - b.home.x)
      .forEach((item) => {
        const placement = library.placements[item.id];
        const object = placement
          ? library.objects[placement.object]
          : undefined;
        if (!object || seen.has(object.id)) return;
        seen.add(object.id);
        targets.push({ object: object.id, title: object.title });
      });

    if (targets.length > 1) {
      setMenu(null);
      useBatchRenameStore.getState().open(targets);
    }
  }, [setMenu, startRename, store, navRef, selectedRef]);

  function startTextEdit(id: string, fresh: boolean) {
    select([id]);
    setEditing({ id, fresh });
  }

  async function createText(at: Point, box?: Rect) {
    const zoom = navRef.current.camera.zoom;
    const size = 20 / zoom;
    const parent = validPath(store, navRef.current.path).slice(-1)[0];
    const placement = await useLibraryStore
      .getState()
      .createContent(
        parent,
        "text",
        "Text",
        JSON.stringify({ ...DEFAULT_TEXT, size }),
        box ?? { x: at.x, y: at.y, width: size * 10, height: size * 1.9 },
      );
    if (placement !== null) {
      await settleNew(canvasId, [placement], at);
      setCanvasTool(canvasId, "select");
      startTextEdit(String(placement), true);
    }
  }

  return {
    createSpaceAt,
    startRename,
    renameSelection,
    startTextEdit,
    createText,
  };
}
