import { useEffect } from "react";
import {
  dialogOpen,
  isTyping,
  mouseShortcutBlocked,
} from "@/features/shortcuts/guards";
import type { ShortcutId } from "@/features/shortcuts/registry";
import { idForEvent, idForMouseEvent } from "@/features/shortcuts/store";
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

/** Runs one clipboard shortcut. Returns false when there was nothing for it to do. */
function perform(id: ShortcutId): boolean {
  if (id === "clip.paste" || id === "clip.pasteLink") {
    if (!useClipboardStore.getState().mode) return false;
    void (id === "clip.pasteLink" ? pasteAsLink() : pasteClipboard());
    return true;
  }
  if (useSelectionStore.getState().selected.length === 0) return false;
  if (id === "clip.copy") copySelection();
  else if (id === "clip.cut") cutSelection();
  else if (id === "clip.duplicateLink") void duplicateSelectionAsLink();
  else void duplicateSelection();
  return true;
}

/**
 * Copy, cut, paste, paste as link and duplicate, on whatever keys or mouse buttons they are
 * bound to. Left alone while you are typing, while text is selected (keyboard only), or while
 * a dialog is open.
 */
export default function ClipboardShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      const id = idForEvent(event);
      if (!id || !CLIPBOARD.includes(id)) return;
      if (isTyping(event.target)) return;
      if (dialogOpen()) return;
      if (window.getSelection()?.toString()) return;
      if (perform(id)) event.preventDefault();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.defaultPrevented) return;
      if (mouseShortcutBlocked(event)) return;
      const id = idForMouseEvent(event);
      if (!id || !CLIPBOARD.includes(id)) return;
      if (perform(id)) {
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
