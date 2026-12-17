import { useEffect } from "react";
import { idForEvent } from "@/features/shortcuts/store";
import { useSelectionStore } from "@/stores/selection";
import { requestDelete } from "./actions";

/**
 * Removes the selection on the Delete shortcut. Backspace always works too.
 * Left alone while you are typing or a dialog is open.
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
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      const { selected } = useSelectionStore.getState();
      if (selected.length === 0) return;
      event.preventDefault();
      requestDelete(selected.map(Number));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return null;
}
