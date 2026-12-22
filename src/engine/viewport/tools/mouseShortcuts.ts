import type { PointerEvent } from "react";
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
  const { canvasId, ref, navRef, setBlur, zoom, actions } = c;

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

      actions.createSpaceAt(
        screenToWorld(camera, {
          x: event.clientX - (box?.left ?? 0),
          y: event.clientY - (box?.top ?? 0),
        }),
      );

      return true;
    }

    case "organize.rename":
      actions.renameSelection();
      return true;

    default:
      return false;
  }
}
