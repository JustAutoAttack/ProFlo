import type { Rect } from "@/domain/canvas/space";
import type { Camera } from "@/engine/camera/camera";
import type { Size } from "@/engine/camera/rebase";
import { turnedFit } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { useCallback, useRef, useState, type RefObject } from "react";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  screenToWorld,
  zoomAt,
  type Point,
} from "@/engine/camera/camera";
import {
  currentSpace,
  homeCameraFor,
  isClose,
  validPath,
} from "@/engine/camera/nav";
import {
  coverRect,
  coversViewport,
  fitRect,
  rebaseIn,
  rebaseOut,
} from "@/engine/camera/rebase";
import { realAffine } from "@/engine/camera/unfold";
import {
  INNER_FLOOR,
  MAX_REL_ZOOM,
  ROOT_FLOOR,
  zoomBaseFor,
  zoomFloorFor,
} from "@/engine/camera/zoomLimits";
import { hitItem } from "@/engine/geometry/items";
import {
  findChildItem,
  unionRect,
  type ChildSpaceItem,
} from "@/domain/canvas/space";
import { useSettingsStore } from "@/stores/settings/settings";
import type { ViewportBase } from "@/engine/viewport/baseTypes";
import {
  EXIT_PADDING,
  EXIT_PRESSURE,
  PRESSURE_RESET_MS,
  TRANSITION_LOCK_MS,
} from "@/engine/viewport/constants";

type Mods = { alt: boolean; ctrl: boolean; meta: boolean };

/** Saves open text before we move to another space, where its editor is not drawn. */
function finishTextEdit() {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && "textEditor" in focused.dataset) {
    focused.blur();
  }
}

/** Zooming, fitting, entering and leaving spaces, and the pressure that unlocks leaving. */
export function useZoomNavigation(
  base: ViewportBase,
  modsHeld: RefObject<Mods>,
) {
  const {
    store,
    navRef,
    sizeRef,
    dragRef,
    transitioningRef,
    commit,
    cancelGlide,
    startGlide,
    selectedRef,
  } = base;

  const pressure = useRef({ value: 0, at: 0, lockUntil: 0 });
  const [pressureShown, setPressureShown] = useState(0);
  const pressureTimer = useRef<number | undefined>(undefined);

  const showPressure = useCallback((value: number) => {
    setPressureShown(value);
    window.clearTimeout(pressureTimer.current);
    if (value > 0) {
      pressureTimer.current = window.setTimeout(
        () => setPressureShown(0),
        PRESSURE_RESET_MS,
      );
    }
  }, []);

  /** Glide until the frame fills the screen (it unfolds on the way), then step inside. */
  const enterSpace = useCallback(
    (item: ChildSpaceItem) => {
      const { camera } = navRef.current;
      const child = store.spaces[item.spaceId];
      startGlide(
        camera,
        coverRect(item.home, sizeRef.current),
        () => {
          const current = navRef.current;
          commit({
            path: [...current.path, item.spaceId],
            camera: rebaseIn(
              current.camera,
              realAffine(child, item.home, sizeRef.current),
            ),
          });
        },
        true,
      );
    },
    [commit, startGlide, store, navRef, sizeRef],
  );

  /** Settle on the home view, step out to the parent (the picture does not change), then glide back a little. */
  const exitSpace = useCallback(() => {
    const current = navRef.current;
    if (current.path.length < 2) return;
    const child = currentSpace(store, current.path);
    const item = findChildItem(
      store.spaces[current.path[current.path.length - 2]],
      child.id,
    );
    if (!item) return;
    finishTextEdit();

    const viewport = sizeRef.current;
    const map = realAffine(child, item.home, viewport);
    const home = rebaseIn(coverRect(item.home, viewport), map);

    const stepOut = () => {
      const now = navRef.current;
      const camera = rebaseOut(now.camera, map);
      commit({ path: now.path.slice(0, -1), camera });
      startGlide(
        camera,
        fitRect(item.home, viewport, EXIT_PADDING),
        undefined,
        true,
      );
    };

    cancelGlide();
    if (isClose(current.camera, home)) stepOut();
    else startGlide(current.camera, home, stepOut, true);
  }, [cancelGlide, commit, startGlide, store, navRef, sizeRef]);

  const applyZoom = useCallback(
    (anchor: Point, factor: number) => {
      const current = navRef.current;
      const viewport = sizeRef.current;
      if (viewport.width === 0) return;

      const now = performance.now();
      const state = pressure.current;

      // Inside a space the floor is a bit below the home view; the root may go further still
      const home = homeCameraFor(store, current.path, viewport);
      const inSpace = home !== null;
      const floor = home
        ? home.zoom * INNER_FLOOR
        : fitRect(store.spaces[store.rootId].bounds, viewport).zoom *
          ROOT_FLOOR;

      let applied = factor;
      if (factor < 1 && current.camera.zoom * factor < floor) {
        // Pushing past "fully zoomed out": hold at the floor and build up pressure
        applied = Math.min(1, Math.max(factor, floor / current.camera.zoom));
        const unlocked =
          modsHeld.current[useSettingsStore.getState().settings.zoomUnlockKey];
        if (inSpace && unlocked && !dragRef.current && now >= state.lockUntil) {
          if (now - state.at > PRESSURE_RESET_MS) state.value = 0;
          state.at = now;
          state.value += Math.log(applied / factor);
          if (state.value >= EXIT_PRESSURE) {
            state.value = 0;
            state.lockUntil = now + TRANSITION_LOCK_MS;
            showPressure(0);
            exitSpace();
            return;
          }
          showPressure(state.value / EXIT_PRESSURE);
        }
      } else if (factor > 1 && state.value > 0) {
        state.value = 0;
        showPressure(0);
      }

      // Hard stop at MAX_REL_ZOOM times the home view, except while aiming at a child space,
      // which has to stay reachable however small it is
      const baseZoom = zoomBaseFor(store, current.path, viewport);
      const overSpace =
        hitItem(
          currentSpace(store, current.path).items,
          screenToWorld(current.camera, anchor),
          current.camera.zoom,
        )?.kind === "space";
      const ceiling = Math.max(
        overSpace
          ? Math.max(MAX_ZOOM, baseZoom * MAX_REL_ZOOM)
          : baseZoom * MAX_REL_ZOOM,
        current.camera.zoom,
      );

      let camera =
        applied === 1
          ? current.camera
          : zoomAt(
              current.camera,
              anchor,
              applied,
              Math.min(MIN_ZOOM, floor),
              ceiling,
            );
      let path = current.path;

      // Zoomed far enough into a child that it fills the viewport: step inside it
      // Not during a drag: the dragged items would be left behind in the outer space
      for (let i = 0; i < 4 && !dragRef.current; i++) {
        const space = currentSpace(store, path);

        let hit: ChildSpaceItem | null = null;
        for (const item of space.items) {
          if (
            item.kind === "space" &&
            coversViewport(camera, item.home, viewport)
          )
            hit = item;
        }
        if (!hit) break;
        camera = rebaseIn(
          camera,
          realAffine(store.spaces[hit.spaceId], hit.home, viewport),
        );
        path = [...path, hit.spaceId];
      }

      // Rebase an active move drag after wheel zoom. Without this, the next
      // pointer event compares coordinates from two different camera transforms
      // and the selected objects jump.
      const activeDrag = dragRef.current;
      const stayedInSameSpace =
        path.length === current.path.length &&
        path.every((id, index) => id === current.path[index]);
      if (stayedInSameSpace && activeDrag?.mode === "move") {
        activeDrag.origins = { ...activeDrag.rects };
        activeDrag.start = screenToWorld(camera, activeDrag.screen);
      }

      if (!stayedInSameSpace) finishTextEdit();
      commit({ path, camera });
    },
    [
      commit,
      exitSpace,
      showPressure,
      store,
      navRef,
      sizeRef,
      dragRef,
      modsHeld,
    ],
  );

  /** Zooms a fit out as far as the turned view needs to still show all of `rect`. */
  const fitTurn = useCallback(
    (camera: Camera, rect: Rect, viewport: Size) => {
      const k = turnedFit(turnOf(base.canvasId), rect, viewport);
      if (k === 1) return camera;
      const center = { x: viewport.width / 2, y: viewport.height / 2 };
      return zoomAt(camera, center, k, 0, Infinity);
    },
    [base.canvasId],
  );

  /** Zooms all the way out to the home view, staying in the current space. */
  const fitView = useCallback(() => {
    const viewport = sizeRef.current;
    if (viewport.width === 0) return;
    if (transitioningRef.current || dragRef.current) return;
    const current = navRef.current;
    const path = validPath(store, current.path);
    const target =
      homeCameraFor(store, path, viewport) ??
      fitRect(store.spaces[store.rootId].bounds, viewport, 0.9);
    startGlide(
      current.camera,
      fitTurn(target, currentSpace(store, path).bounds, viewport),
    );
  }, [startGlide, store, navRef, sizeRef, transitioningRef, dragRef, fitTurn]);

  /** Zooms about the middle of the view. Zooming out stops at the floor and never leaves. */
  const zoomBy = useCallback(
    (factor: number) => {
      const viewport = sizeRef.current;
      if (viewport.width === 0) return;
      if (transitioningRef.current) return;
      cancelGlide();
      const anchor = { x: viewport.width / 2, y: viewport.height / 2 };
      if (factor >= 1) {
        applyZoom(anchor, factor);
        return;
      }
      const current = navRef.current;
      const floor = zoomFloorFor(
        store,
        validPath(store, current.path),
        viewport,
      );
      const min = Math.min(floor, current.camera.zoom);
      const camera = zoomAt(current.camera, anchor, factor, min);
      // Keeps a moved item from jumping when the pointer next moves
      const drag = dragRef.current;
      if (drag?.mode === "move") {
        drag.origins = { ...drag.rects };
        drag.start = screenToWorld(camera, drag.screen);
      }
      commit({ ...current, camera });
    },
    [
      applyZoom,
      cancelGlide,
      commit,
      store,
      navRef,
      sizeRef,
      transitioningRef,
      dragRef,
    ],
  );

  /** Sets the zoom to a percentage of the home view. */
  const setZoomPercent = useCallback(
    (percent: number) => {
      const current = navRef.current;
      const path = validPath(store, current.path);
      const floor = zoomFloorFor(store, path, sizeRef.current);
      zoomBy((floor * (1 + percent / 100)) / current.camera.zoom);
    },
    [store, zoomBy, navRef, sizeRef],
  );

  /** Glides to frame whatever is selected. */
  const focusSelection = useCallback(() => {
    const current = navRef.current;
    const items = currentSpace(store, validPath(store, current.path)).items;
    const chosen = items.filter((item) =>
      selectedRef.current.includes(item.id),
    );
    if (chosen.length > 0 && sizeRef.current.width > 0) {
      const rect = unionRect(chosen.map((item) => item.home));
      const viewport = sizeRef.current;
      startGlide(
        current.camera,
        fitTurn(fitRect(rect, viewport, 0.65), rect, viewport),
      );
    }
  }, [startGlide, store, navRef, sizeRef, selectedRef, fitTurn]);

  return {
    pressureShown,
    enterSpace,
    exitSpace,
    applyZoom,
    fitView,
    zoomBy,
    setZoomPercent,
    focusSelection,
  };
}
