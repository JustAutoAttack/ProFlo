import { useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { ShortcutId } from "@/features/shortcuts/registry";
import { idForEvent } from "@/features/shortcuts/store";
import { QUICK_SLOTS, runQuickSlot, useQuickSlots } from "@/stores/quickSlots";
import { useLibraryStore } from "@/stores/library";
import { usePlainColorsStore } from "@/stores/plainColors";
import { useNavigationStore } from "@/stores/navigation";
import { useFilterStore } from "@/stores/filter";
import { useSelectionStore } from "@/stores/selection";
import type { Tool } from "@/stores/tool";
import { setCanvasTool, useViewportStore } from "@/stores/viewport";

function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return Boolean(
    element &&
    (element.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)),
  );
}

function selectedIds(): number[] {
  return useSelectionStore.getState().selected.map(Number);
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
 * Tool, organize, arrange and breadcrumb shortcuts, all read from the shortcut registry.
 * Left alone while you are typing or while a dialog is open. "Back" goes to the parent space,
 * and "forward" goes down again along the path you just came back from.
 */
export default function Hotkeys() {
  const forward = useRef<number[]>([]);

  useEffect(() => {
    const setTool = (tool: Tool) =>
      setCanvasTool(useViewportStore.getState().active, tool);

    const actions: Partial<Record<ShortcutId, () => void>> = {
      "tool.select": () => setTool("select"),
      "tool.pan": () => setTool("pan"),
      "tool.brush": () => setTool("brush"),
      "tool.text": () => setTool("text"),
      "tool.eraser": () => setTool("eraser"),
      "view.plainColors": () => usePlainColorsStore.getState().toggle(),
      "view.search": () => {
        const filter = useFilterStore.getState();
        if (filter.open) document.getElementById("proflo-search")?.focus();
        else filter.setOpen(true);
      },
      "view.newWindow": () => void invoke("new_window").catch(() => undefined),
      "organize.group": toggleGroup,
      "organize.newSpaceFrom": newSpaceFromSelection,
      "arrange.front": () => restack(true),
      "arrange.back": () => restack(false),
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
      if (document.querySelector('[role="dialog"]')) return;
      const id = idForEvent(event);
      const action = id ? actions[id] : undefined;
      if (!action) return;
      event.preventDefault();
      action();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return null;
}
