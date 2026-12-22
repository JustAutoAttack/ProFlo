import { useEffect } from "react";
import {
  dialogOpen,
  isTyping,
  mouseShortcutBlocked,
} from "@/domain/shortcuts/guards";
import { idForEvent, idForMouseEvent } from "@/stores/ui/shortcuts";
import { useSelectionStore } from "@/stores/canvas/selection";
import { requestDelete } from "@/modules/safety/trash/deleteActions";

/** Asks to delete the selection. Returns false when nothing is selected. */
function deleteSelection(): boolean {
  const { selected } = useSelectionStore.getState();
  if (selected.length === 0) return false;
  requestDelete(selected.map(Number));
  return true;
}

/**
 * Removes the selection on the Delete shortcut, on a key or a mouse button. Backspace always
 * works too. Left alone while you are typing or a dialog is open.
 */
export default function DeleteShortcut() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      const plain = !(
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      );
      const backspace = event.key === "Backspace" && plain;
      if (!backspace && idForEvent(event) !== "organize.delete") return;
      if (isTyping(event.target)) return;
      if (dialogOpen()) return;
      if (deleteSelection()) event.preventDefault();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.defaultPrevented) return;
      if (mouseShortcutBlocked(event)) return;
      if (idForMouseEvent(event) !== "organize.delete") return;
      if (deleteSelection()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);
  return null;
}
