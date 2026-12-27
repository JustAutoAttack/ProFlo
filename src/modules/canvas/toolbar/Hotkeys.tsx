import type { Id } from "@/domain/library/library";
import { useEffect, useRef } from "react";
import { newWindow } from "@/ipc/window";
import type { ShortcutId } from "@/domain/shortcuts/registry";
import {
  dialogOpen,
  isTyping,
  mouseShortcutBlocked,
} from "@/domain/shortcuts/guards";
import { idForEvent, idForMouseEvent } from "@/stores/ui/shortcuts";
import { QUICK_SLOTS, useQuickSlots } from "@/stores/ui/quickSlots";
import { runQuickSlot } from "@/modules/personalization/quick-actions/runQuickSlot";
import { arrangeSelection } from "@/modules/organization/auto-layout/arrangeSelection";
import { useLibraryStore } from "@/stores/library/library";
import { getCanvasHandle } from "@/stores/canvas/canvasHandles";
import { usePlainColorsStore } from "@/stores/settings/plainColors";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useFilterStore } from "@/stores/library/filter";
import { useSelectionStore } from "@/stores/canvas/selection";
import type { Tool } from "@/stores/canvas/tool";
import { setCanvasTool, useCanvasStore } from "@/stores/canvas/canvas";

function selectedIds(): Id[] {
  return useSelectionStore.getState().selected;
}

/** Groups the selection, or ungroups it if any of it is already grouped. */
function toggleGroup() {
  const ids = selectedIds();
  if (ids.length === 0) return;
  const store = useLibraryStore.getState();
  const grouped = ids.some((id) => store.library.placements[id]?.group != null);
  if (grouped) void store.ungroup(ids);
  else if (ids.length > 1) void store.group(ids);
}

function newSpaceFromSelection() {
  const ids = selectedIds();
  if (ids.length === 0) return;
  void useLibraryStore.getState().moveToNewSpace(ids, "New space");
}

function restack(toFront: boolean) {
  const ids = selectedIds();
  if (ids.length === 0) return;
  void useLibraryStore.getState().restack(ids, toFront);
}

/**
 * Tool, organize, arrange and breadcrumb shortcuts, all read from the shortcut registry, on the
 * keyboard and on the mouse (middle, back, forward and other extra buttons). Left alone while
 * you are typing or while a dialog is open. "Back" goes to the parent space, and "forward"
 * goes down again along the path you just came back from.
 */
export default function Hotkeys() {
  const forward = useRef<Id[]>([]);

  useEffect(() => {
    // With a box dragged out, text and shape keys make the object at that size
    const setTool = (tool: Tool) => {
      const { active } = useCanvasStore.getState();
      if (getCanvasHandle(active)?.fillArea(tool)) return;
      setCanvasTool(active, tool);
    };

    const actions: Partial<Record<ShortcutId, () => void>> = {
      "tool.select": () => setTool("select"),
      "tool.pan": () => setTool("pan"),
      "tool.brush": () => setTool("brush"),
      "tool.text": () => setTool("text"),
      "tool.rectangle": () => setTool("rectangle"),
      "tool.ellipse": () => setTool("ellipse"),
      "tool.line": () => setTool("line"),
      "tool.arrow": () => setTool("arrow"),
      "tool.comment": () => setTool("comment"),
      "tool.eraser": () => setTool("eraser"),
      "view.plainColors": () => usePlainColorsStore.getState().toggle(),
      "view.search": () => {
        const filter = useFilterStore.getState();
        if (filter.open) document.getElementById("proflo-search")?.focus();
        else filter.setOpen(true);
      },
      "view.newWindow": () => void newWindow().catch(() => undefined),
      "organize.group": toggleGroup,
      "organize.newSpaceFrom": newSpaceFromSelection,
      "arrange.front": () => restack(true),
      "arrange.back": () => restack(false),
      "arrange.grid": () => arrangeSelection("grid"),
      "arrange.row": () => arrangeSelection("row"),
      "arrange.column": () => arrangeSelection("column"),
      "nav.back": () => {
        const navigation = useNavigationStore.getState();
        const path = navigation.path;
        if (path.length < 2) return;
        const remembered = forward.current;
        const stillAhead =
          remembered.length >= path.length &&
          path.every((id, i) => remembered[i] === id);
        if (!stillAhead) forward.current = path;
        navigation.goToPath(path.slice(0, -1));
      },
      "nav.forward": () => {
        const navigation = useNavigationStore.getState();
        const path = navigation.path;
        const ahead = forward.current;
        if (
          ahead.length > path.length &&
          path.every((id, i) => ahead[i] === id)
        ) {
          navigation.goToPath(ahead.slice(0, path.length + 1));
        }
      },
    };

    // Quick slots run whatever they were set to in Settings
    for (let n = 1; n <= QUICK_SLOTS; n++) {
      actions[`quick.slot${n}` as ShortcutId] = () => runQuickSlot(n);
    }
    void useQuickSlots.getState().load();

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      if (isTyping(event.target)) return;
      if (dialogOpen()) return;
      const id = idForEvent(event);
      const action = id ? actions[id] : undefined;
      if (!action) return;
      event.preventDefault();
      action();
    }

    // Runs before the canvas sees the press. The canvas handles its own shortcuts (zoom, fit,
    // the radial menu and so on), which are not in `actions`, so the two never overlap.
    function onPointerDown(event: PointerEvent) {
      if (mouseShortcutBlocked(event)) return;
      const id = idForMouseEvent(event);
      const action = id ? actions[id] : undefined;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      action();
    }

    // Middle-click autoscroll would otherwise start under a middle-mouse shortcut
    function onMouseDown(event: MouseEvent) {
      if (event.button !== 1 || isTyping(event.target)) return;
      event.preventDefault();
    }

    // Back and forward buttons would otherwise navigate the web view
    function onButtonRelease(event: MouseEvent) {
      if (event.button >= 3) event.preventDefault();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("mousedown", onMouseDown, true);
    window.addEventListener("mouseup", onButtonRelease, true);
    window.addEventListener("auxclick", onButtonRelease, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("mouseup", onButtonRelease, true);
      window.removeEventListener("auxclick", onButtonRelease, true);
    };
  }, []);

  return null;
}
