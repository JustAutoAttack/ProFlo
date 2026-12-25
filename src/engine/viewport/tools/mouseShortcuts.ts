import type { PointerEvent } from "react";
import { localPoint } from "@/engine/viewport/localPoint";
import { screenToWorld } from "@/engine/camera/camera";
// VIOLATION: engine imports features. Move the ShortcutId type to domain/.
import type { ShortcutId } from "@/domain/shortcuts/registry";
import { useRadialStore } from "@/stores/ui/radial";
import { useSettingsStore } from "@/stores/settings/settings";
import type { ViewportController } from "@/engine/viewport/controller";
import { ZOOM_STEP } from "@/engine/viewport/constants";

/** Runs the action bound to a mouse button. Returns false if the shortcut is not one we handle. */
export function executeMouseShortcut(
  c: ViewportController,
  id: ShortcutId,
  event: PointerEvent<HTMLDivElement>,
): boolean {
  const { canvasId, ref, navRef, setBlur, zoom, actions, turning } = c;

  switch (id) {
    case "view.radialMenu":
      useRadialStore.getState().open(canvasId, event.clientX, event.clientY);
      return true;

    case "view.blur":
      setBlur((value) => !value);
      return true;

    case "view.fit":
      zoom.fitView();
      return true;

    case "view.focusSelection":
      zoom.focusSelection();
      return true;

    case "view.zoomIn":
      zoom.zoomBy(ZOOM_STEP);
      return true;

    case "view.zoomOut":
      zoom.zoomBy(1 / ZOOM_STEP);
      return true;

    case "view.names": {
      const { settings, update } = useSettingsStore.getState();
      update({ showNames: !settings.showNames });
      return true;
    }

    case "organize.newSpace": {
      const { camera } = navRef.current;
      const box = ref.current?.getBoundingClientRect();

      if (box) {
        actions.createSpaceAt(
          screenToWorld(camera, localPoint(canvasId, box, event)),
        );
      }

      return true;
    }

    case "view.rotateLeft":
    case "view.rotateRight":
    case "view.flipHorizontal":
    case "view.flipVertical":
    case "view.resetTurn": {
      const box = ref.current?.getBoundingClientRect();
      const at = box && {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      };
      if (id === "view.rotateLeft") turning.rotate(-1, at);
      else if (id === "view.rotateRight") turning.rotate(1, at);
      else if (id === "view.flipHorizontal") turning.flip("horizontal", at);
      else if (id === "view.flipVertical") turning.flip("vertical", at);
      else turning.reset(at);
      return true;
    }

    case "organize.rename":
      actions.renameSelection();
      return true;

    default:
      return false;
  }
}
