import { useEffect } from "react";
import type { ShortcutId } from "@/features/shortcuts/registry";
import { idForEvent } from "@/features/shortcuts/store";
import { useClipboardStore } from "@/stores/clipboard";
import { useSelectionStore } from "@/stores/selection";
import {
  copySelection,
  cutSelection,
  duplicateSelection,
  duplicateSelectionAsLink,
  pasteAsLink,
  pasteClipboard,
} from "./actions";

const CLIPBOARD: ShortcutId[] = [
  "clip.copy",
  "clip.cut",
  "clip.paste",
  "clip.pasteLink",
  "clip.duplicate",
  "clip.duplicateLink",
];

/**
 * Copy, cut, paste, paste as link and duplicate, on whatever keys they are bound to.
 * Left alone while you are typing, while text is selected, or while a dialog is open.
 */
export default function ClipboardShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      const id = idForEvent(event);
      if (!id || !CLIPBOARD.includes(id)) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      if (window.getSelection()?.toString()) return;

      if (id === "clip.paste" || id === "clip.pasteLink") {
        if (!useClipboardStore.getState().mode) return;
        event.preventDefault();
        void (id === "clip.pasteLink" ? pasteAsLink() : pasteClipboard());
        return;
      }
      if (useSelectionStore.getState().selected.length === 0) return;
      event.preventDefault();
      if (id === "clip.copy") copySelection();
      else if (id === "clip.cut") cutSelection();
      else if (id === "clip.duplicateLink") void duplicateSelectionAsLink();
      else void duplicateSelection();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return null;
}
