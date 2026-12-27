import { useAreaStore } from "@/stores/canvas/area";
import { useEffect } from "react";
import { screenToWorld } from "@/engine/camera/camera";
import {
  // VIOLATION: engine imports features. Move shortcuts store/registry to stores/ and domain/.
  matches,
  useShortcutStore,
} from "@/stores/ui/shortcuts";
import { eventToCombo } from "@/domain/shortcuts/registry";
import { useLibraryStore } from "@/stores/library/library";
import { useRadialStore } from "@/stores/ui/radial";
import { useSettingsStore } from "@/stores/settings/settings";
import {
  getCanvasTool,
  setCanvasTool,
  useCanvasStore,
} from "@/stores/canvas/canvas";
import type { ViewportController } from "@/engine/viewport/controller";
import { ZOOM_STEP } from "@/engine/viewport/constants";

/**
 * Hold the pan key (Space by default) to pan, Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes, B toggles blur
 * while gliding, I toggles image labels, Escape closes the menu or leaves the current space,
 * N creates a space in the middle of the view, R renames.
 */
export function useViewportKeys(c: ViewportController) {
  const {
    store,
    canvasId,
    ref,
    navRef,
    sizeRef,
    spaceHeld,
    menu,
    setMenu,
    setBlur,
    setPanMode,
    zoom,
    actions,
  } = c;
  const { exitSpace, fitView, focusSelection, zoomBy } = zoom;
  const { createSpaceAt, renameSelection } = actions;
  const { rotate, flip, reset } = c.turning;

  useEffect(() => {
    function releaseSpace() {
      spaceHeld.current = false;
      setPanMode(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (useCanvasStore.getState().active !== canvasId) return;
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (document.querySelector('[role="dialog"]')) return;

      const panKey = useShortcutStore.getState().bindings["view.pan"];
      // The bare key only, so Ctrl or Shift combos on the same key still work
      if (eventToCombo(event) === panKey) {
        event.preventDefault();
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused !== document.body) {
          focused.blur();
        }
        spaceHeld.current = true;
        setPanMode(true);
        return;
      }

      if (event.metaKey || event.ctrlKey) {
        const key = event.key.toLowerCase();
        if (key === "z" && !event.shiftKey) {
          event.preventDefault();
          void useLibraryStore.getState().undo();
        } else if ((key === "z" && event.shiftKey) || key === "y") {
          event.preventDefault();
          void useLibraryStore.getState().redo();
        }
        if (key === "z" || key === "y") return;
      }

      if (matches(event, "view.radialMenu")) {
        event.preventDefault();

        const bounds = ref.current?.getBoundingClientRect();

        if (bounds) {
          useRadialStore
            .getState()
            .open(
              canvasId,
              bounds.left + bounds.width / 2,
              bounds.top + bounds.height / 2,
            );
        }

        return;
      }

      if (matches(event, "view.blur")) setBlur((value) => !value);
      if (matches(event, "view.fit")) fitView();

      if (matches(event, "view.focusSelection")) {
        event.preventDefault();
        focusSelection();
      }

      if (matches(event, "view.zoomIn")) zoomBy(ZOOM_STEP);
      if (matches(event, "view.zoomOut")) zoomBy(1 / ZOOM_STEP);
      if (matches(event, "view.names")) {
        const { settings, update } = useSettingsStore.getState();
        update({ showNames: !settings.showNames });
      }
      if (matches(event, "view.rotateLeft")) rotate(-1);
      if (matches(event, "view.rotateRight")) rotate(1);
      if (matches(event, "view.flipHorizontal")) flip("horizontal");
      if (matches(event, "view.flipVertical")) flip("vertical");
      if (matches(event, "view.resetTurn")) reset();
      if (event.key === "Escape") {
        if (menu) setMenu(null);
        else if (useAreaStore.getState().area) useAreaStore.getState().clear();
        else if (getCanvasTool(canvasId) !== "select") {
          setCanvasTool(canvasId, "select");
        } else exitSpace();
      }

      if (matches(event, "organize.newSpace")) {
        event.preventDefault();
        const { camera } = navRef.current;
        const viewport = sizeRef.current;
        const { area, clear } = useAreaStore.getState();
        if (area?.canvasId === canvasId) {
          const { x, y, width, height } = area.rect;
          clear();
          createSpaceAt({ x: x + width / 2, y: y + height / 2 }, area.rect);
        } else {
          createSpaceAt(
            screenToWorld(camera, {
              x: viewport.width / 2,
              y: viewport.height / 2,
            }),
          );
        }
      }

      if (matches(event, "organize.rename")) {
        event.preventDefault();
        renameSelection();
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code === useShortcutStore.getState().bindings["view.pan"]) {
        releaseSpace();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseSpace);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseSpace);
    };
  }, [
    createSpaceAt,
    rotate,
    flip,
    reset,
    exitSpace,
    fitView,
    focusSelection,
    menu,
    renameSelection,
    store,
    canvasId,
    zoomBy,
    ref,
    navRef,
    sizeRef,
    spaceHeld,
    setMenu,
    setBlur,
    setPanMode,
  ]);
}
