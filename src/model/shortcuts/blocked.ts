/**
 * Keys and combos that cannot be given to a shortcut. A combo is text like "Mod+Shift+KeyV":
 * modifiers first, then the physical key (KeyboardEvent.code).
 */

/** Never usable, with any modifiers. */
const NEVER = new Set([
  "Tab",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "PrintScreen",
  "Pause",
  "ContextMenu",
  "IntlRo",
  "IntlYen",
  "Lang1",
  "Lang2",
  "NonConvert",
  "Convert",
  "KanaMode",
  // Left and right click are for selecting, dragging and the context menu
  "MouseLeft",
  "MouseRight",
]);

/** Not usable on their own, but fine with a modifier. They are needed for typing and editing. */
const NEEDS_MODIFIER = new Set([
  "Enter",
  "NumpadEnter",
  "Space",
  "Escape",
  "Backspace",
  "Insert",
]);

/** Exact combos the system or the web view already uses. */
const RESERVED = new Set([
  "F1",
  "F5",
  "F11",
  "F12",
  "Mod+KeyR",
  "Mod+Shift+KeyR",
  "Mod+KeyW",
  "Mod+KeyQ",
  "Mod+KeyH",
  "Mod+KeyM",
  "Mod+KeyA",
  "Mod+Shift+KeyI",
  "Mod+Alt+KeyI",
  "Alt+F4",
  "Alt+Tab",
  "Alt+Space",
  "Mod+Tab",
  "Mod+Space",
]);

/**
 * Why a combo cannot be assigned, or null if it can. The text finishes the sentence
 * "That shortcut cannot be used: …".
 */
export function blockedReason(combo: string, id?: string): string | null {
  const parts = combo.split("+");
  const code = parts[parts.length - 1];
  const mods = parts.slice(0, -1);

  if (mods.includes("Meta")) {
    return "the operating system uses the Windows key";
  }

  if (code === "MouseLeft" || code === "MouseRight") {
    return "left and right click are used for selecting and the context menu";
  }

  if (NEVER.has(code)) {
    return "that key is reserved";
  }

  // Held down to pan, so it is one plain key, and Space is allowed
  if (id === "view.pan") {
    if (mods.length > 0 || code.startsWith("Mouse")) {
      return "a hold shortcut must be a single keyboard key";
    }
    if (code === "Space") return null;
  }

  if (mods.length === 0 && NEEDS_MODIFIER.has(code)) {
    return "that key needs Ctrl, Alt or Shift with it";
  }

  if (RESERVED.has(combo)) {
    return "the system or the app window already uses it";
  }

  return null;
}
