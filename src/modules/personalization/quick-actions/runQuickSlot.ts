import { useBrushStore } from "@/stores/canvas/brush";
import { setCanvasTool, useCanvasStore } from "@/stores/canvas/canvas";
import { getCanvasHandle } from "@/stores/canvas/canvasHandles";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useEraserStore } from "@/stores/canvas/eraser";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { pushEvent } from "@/stores/ui/feed";
import { useFocusStore } from "@/stores/ui/focus";
import { useLibraryStore } from "@/stores/library/library";
import { useQuickSlots, type OpenTarget } from "@/stores/ui/quickSlots";
import { openTrash } from "@/stores/backup/trashUi";
import {
  rotateSelection,
  scaleSelection,
} from "@/modules/editing/transform/transformSelection";
import { useChangelogDialog } from "@/modules/personalization/changelog/changelogStore";
import { useSettingsPage } from "@/modules/personalization/settings/pageStore";
import { currentDock, useLayoutsStore } from "@/modules/workspaces";

function openTarget(target: OpenTarget) {
  switch (target) {
    case "settings":
      useSettingsPage.getState().setOpen(true);
      return;
    case "dashboard":
      useDashboardStore.getState().show();
      return;
    case "focus":
      useFocusStore.getState().toggle();
      return;
    case "trash":
      openTrash();
      return;
    case "changelog":
      useChangelogDialog.getState().show();
      return;
  }
}

/**
 * Runs what slot `n` (1 to 10) is set to. Does nothing for an empty slot. `origin` is the
 * screen point the radial menu was opened at; new objects are placed there.
 */
export function runQuickSlot(n: number, origin?: { x: number; y: number }) {
  const action = useQuickSlots.getState().slots[n - 1];
  if (!action) return;
  const active = useCanvasStore.getState().active;
  switch (action.type) {
    case "exit": {
      const navigation = useNavigationStore.getState();
      if (navigation.path.length > 1) {
        navigation.goToPath(navigation.path.slice(0, -1));
      }
      return;
    }
    case "brush": {
      const brush = useBrushStore.getState();
      if (!brush.presets.some((p) => p.name === action.name)) return;
      brush.applyPreset(action.name);
      setCanvasTool(active, "brush");
      return;
    }
    case "eraser":
      useEraserStore.getState().setSize(action.size);
      setCanvasTool(active, "eraser");
      return;
    case "layout": {
      const dock = currentDock();
      if (dock && useLayoutsStore.getState().apply(action.name, dock)) {
        pushEvent(`Switched to layout “${action.name}”`);
      }
      return;
    }
    case "project":
      if (useLibraryStore.getState().library.objects[action.id]) {
        useDashboardStore.getState().enter(action.id);
      }
      return;
    case "open":
      openTarget(action.target);
      return;
    case "create":
      getCanvasHandle(active)?.createAt(action.kind, origin ?? null);
      return;
    case "rotate":
      void rotateSelection(action.degrees);
      return;
    case "scale":
      void scaleSelection(action.factor);
      return;
    case "zoom":
      getCanvasHandle(active)?.setZoomPercent(action.percent);
      return;
  }
}
