import { useCallback, useEffect } from "react";
import { routeTo } from "@/domain/library/route";
import { useCommentStore } from "@/stores/canvas/comments";
import { useLibraryStore } from "@/stores/library/library";
import { fitRect } from "@/engine/camera/rebase";
import {
  currentSpace,
  homeCameraFor,
  validChain,
  validPath,
} from "@/engine/camera/nav";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useSessionStore } from "@/stores/canvas/session";
import { useCanvasStore } from "@/stores/canvas/canvas";
import type { ViewportBase } from "@/engine/viewport/baseTypes";
import { findItem } from "@/engine/scene/itemQueries";

/**
 * Keeps the canvas and the rest of the app agreeing on where we are: answers navigation
 * requests, steps back after an undo, reports the path, and saves the view.
 */
export function useNavigationSync(base: ViewportBase) {
  const {
    store,
    canvasId,
    size,
    sizeRef,
    nav,
    navRef,
    commit,
    cancelGlide,
    select,
    dragRef,
  } = base;
  const active = useCanvasStore((state) => state.active === canvasId);

  const goToComment = useCallback(
    (id: number) => {
      const { library } = useLibraryStore.getState();
      const placement = library.placements[id];
      if (!placement || library.objects[placement.object]?.kind !== "comment")
        return;
      const here = navRef.current.path;
      const route = routeTo(library, Number(here[0]), placement.space);
      const path = route && validChain(store, route.map(String));
      if (!path) return;
      const viewport = sizeRef.current;
      const space = currentSpace(store, path);
      // A pin has no size to fit: keep the zoom if already there, and put it in the middle
      const { zoom } =
        here.join("/") === path.join("/")
          ? navRef.current.camera
          : (homeCameraFor(store, path, viewport) ??
            fitRect(space.bounds, viewport, 0.9));
      commit({
        path,
        camera: {
          zoom,
          x: viewport.width / 2 - placement.rect.x * zoom,
          y: viewport.height / 2 - placement.rect.y * zoom,
        },
      });
      // Entering a space clears the selection once the canvas settles, so select after it
      window.setTimeout(() => {
        select([String(id)]);
        useCommentStore.getState().show(id);
      }, 120);
    },
    [store, commit, select, navRef, sizeRef],
  );

  // The tree, breadcrumbs and buttons ask the canvas to go somewhere through the navigation store
  useEffect(() => {
    return useNavigationStore.subscribe((state, previous) => {
      const target = state.target;
      if (!target || target === previous.target) return;
      if (useCanvasStore.getState().active !== canvasId) return;
      const viewport = sizeRef.current;
      if (viewport.width === 0) return;
      cancelGlide();

      if (target.kind === "path") {
        const path = validChain(store, target.path.map(String));
        if (!path) return;
        const space = currentSpace(store, path);
        commit({
          path,
          camera:
            homeCameraFor(store, path, viewport) ??
            fitRect(space.bounds, viewport, 0.9),
        });
        select([]);
        return;
      }

      const found = findItem(store, String(target.placement));
      if (!found) {
        goToComment(target.placement);
        return;
      }
      const { path, item } = found;
      if (item.kind === "space") {
        // Open it
        const inside = [...path, item.spaceId];
        commit({
          path: inside,
          camera:
            homeCameraFor(store, inside, viewport) ??
            fitRect(store.spaces[item.spaceId].bounds, viewport, 0.9),
        });
        select([]);
      } else {
        // Bring the object into view
        commit({ path, camera: fitRect(item.home, viewport, 0.4) });
        select([item.id]);
      }
    });
  }, [store, cancelGlide, commit, select, canvasId, sizeRef, goToComment]);

  // An undo can remove the space you are standing in: step back to the nearest one that remains
  useEffect(() => {
    const { path } = navRef.current;
    const kept = validPath(store, path);
    if (kept.length === path.length) return;
    cancelGlide();
    const space = store.spaces[kept[kept.length - 1]];
    commit({
      path: kept,
      camera: fitRect(space.bounds, sizeRef.current, 0.9),
    });
  }, [store, commit, cancelGlide, navRef, sizeRef]);

  const pathKey = validPath(store, nav.path).join("/");
  const currentId = pathKey.split("/").slice(-1)[0];
  useEffect(() => {
    if (!active) return;
    // A selection being carried into a space stays selected
    useSelectionStore
      .getState()
      .setSpace(Number(currentId), dragRef.current !== null);
  }, [currentId, active, dragRef]);

  // Tell the breadcrumbs where we are
  useEffect(() => {
    const ids = pathKey.split("/").map(Number);
    useCanvasStore.getState().setPath(canvasId, ids);
    if (active) useNavigationStore.getState().setPath(ids);
  }, [pathKey, active, canvasId]);

  // Remember where we are, so the next launch picks up here. Waits for the first measure,
  // because before that the camera is a placeholder and would overwrite the saved view.
  const measured = size.width > 0;
  useEffect(() => {
    if (!measured) return;
    useSessionStore
      .getState()
      .setNav(canvasId, validPath(store, nav.path).map(Number), nav.camera);
  }, [measured, nav, store, canvasId]);
}
