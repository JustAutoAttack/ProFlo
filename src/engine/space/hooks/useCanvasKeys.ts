import { useEffect } from "react";
import { screenToWorld } from "@/engine/camera/camera";
import {
  // VIOLATION: engine imports features. Move shortcuts store/registry to stores/ and domain/.
  matches,
} from "@/features/shortcuts/store";
import { useLibraryStore } from "@/stores/library";
import { useRadialStore } from "@/stores/radial";
import { useSettingsStore } from "@/stores/settings";
import {
  getCanvasTool,
  setCanvasTool,
  useViewportStore,
} from "@/stores/viewport";
import type { CanvasController } from "../controller";
import { ZOOM_STEP } from "../constants";

/**
 * Hold Space to pan, Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes, B toggles blur
 * while gliding, I toggles image labels, Escape closes the menu or leaves the current space,
 * N creates a space in the middle of the view, R renames.
 */
export function useCanvasKeys(c: CanvasController) {
  const {
    store,
    viewportId,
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

  useEffect(() => {
    function releaseSpace() {
      spaceHeld.current = false;
      setPanMode(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (useViewportStore.getState().active !== viewportId) return;
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (document.querySelector('[role="dialog"]')) return;

      if (event.code === "Space") {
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
              viewportId,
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
      if (event.key === "Escape") {
        if (menu) setMenu(null);
        else if (getCanvasTool(viewportId) !== "select") {
          setCanvasTool(viewportId, "select");
        } else exitSpace();
      }

      if (matches(event, "organize.newSpace")) {
        event.preventDefault();
        const { camera } = navRef.current;
        const viewport = sizeRef.current;
        createSpaceAt(
          screenToWorld(camera, {
            x: viewport.width / 2,
            y: viewport.height / 2,
          }),
        );
      }

      if (matches(event, "organize.rename")) {
        event.preventDefault();
        renameSelection();
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") releaseSpace();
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
    exitSpace,
    fitView,
    focusSelection,
    menu,
    renameSelection,
    store,
    viewportId,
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
