import { useEffect } from "react";
import {
  dialogOpen,
  isTyping,
  mouseShortcutBlocked,
} from "@/domain/shortcuts/guards";
import type { ShortcutId } from "@/domain/shortcuts/registry";
import { idForEvent, idForMouseEvent } from "@/stores/ui/shortcuts";
import { useClipboardStore } from "@/stores/canvas/clipboard";
import { pasteImagePaths } from "@/engine/viewport/import/imagePaste";
import { readClipboardImages } from "@/ipc/assets";
import { useSelectionStore } from "@/stores/canvas/selection";
import {
  copySelection,
  cutSelection,
  duplicateSelection,
  duplicateSelectionAsLink,
  pasteAsLink,
  pasteClipboard,
} from "@/modules/editing/clipboard/clipboardActions";

const CLIPBOARD: ShortcutId[] = [
  "clip.copy",
  "clip.cut",
  "clip.paste",
  "clip.pasteLink",
  "clip.duplicate",
  "clip.duplicateLink",
];

/** Pastes images from the system clipboard if there are any, otherwise copied objects. */
async function paste() {
  const paths = await readClipboardImages().catch(() => [] as string[]);
  if (paths.length > 0 && (await pasteImagePaths(paths))) {
    useClipboardStore.getState().clear();
    return;
  }
  if (useClipboardStore.getState().mode) await pasteClipboard();
}

/** Runs one clipboard shortcut. Returns false when there was nothing for it to do. */
function perform(id: ShortcutId): boolean {
  if (id === "clip.paste") {
    void paste();
    return true;
  }
  if (id === "clip.pasteLink") {
    if (!useClipboardStore.getState().mode) return false;
    void pasteAsLink();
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
