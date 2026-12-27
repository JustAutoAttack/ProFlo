/**
 * Every shortcut the user can change, and the ones that are fixed.
 * A combo is text like "Alt+Comma", "Mod+Shift+KeyV", or "Shift+MouseLeft".
 * Mod is Ctrl, or Cmd on a Mac.
 */
export const CATEGORIES = [
  "Tools",
  "Quick slots",
  "Organize",
  "Clipboard",
  "Arrange",
  "Navigation",
  "View",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const DEFINITIONS = [
  { id: "tool.select", label: "Select", category: "Tools", combo: "KeyV" },
  { id: "tool.pan", label: "Pan", category: "Tools", combo: "KeyM" },
  { id: "tool.brush", label: "Drawing", category: "Tools", combo: "KeyD" },
  { id: "tool.text", label: "Text", category: "Tools", combo: "KeyT" },
  {
    id: "tool.rectangle",
    label: "Rectangle",
    category: "Tools",
    combo: "KeyR",
  },
  { id: "tool.ellipse", label: "Ellipse", category: "Tools", combo: "KeyO" },
  { id: "tool.line", label: "Line", category: "Tools", combo: "KeyL" },
  { id: "tool.arrow", label: "Arrow", category: "Tools", combo: "Shift+KeyL" },
  { id: "tool.comment", label: "Comment", category: "Tools", combo: "KeyC" },
  { id: "tool.eraser", label: "Eraser", category: "Tools", combo: "KeyE" },

  {
    id: "quick.slot1",
    label: "Quick slot 1",
    category: "Quick slots",
    combo: "Digit1",
  },
  {
    id: "quick.slot2",
    label: "Quick slot 2",
    category: "Quick slots",
    combo: "Digit2",
  },
  {
    id: "quick.slot3",
    label: "Quick slot 3",
    category: "Quick slots",
    combo: "Digit3",
  },
  {
    id: "quick.slot4",
    label: "Quick slot 4",
    category: "Quick slots",
    combo: "Digit4",
  },
  {
    id: "quick.slot5",
    label: "Quick slot 5",
    category: "Quick slots",
    combo: "Digit5",
  },
  {
    id: "quick.slot6",
    label: "Quick slot 6",
    category: "Quick slots",
    combo: "Digit6",
  },
  {
    id: "quick.slot7",
    label: "Quick slot 7",
    category: "Quick slots",
    combo: "Digit7",
  },
  {
    id: "quick.slot8",
    label: "Quick slot 8",
    category: "Quick slots",
    combo: "Digit8",
  },
  {
    id: "quick.slot9",
    label: "Quick slot 9",
    category: "Quick slots",
    combo: "Digit9",
  },
  {
    id: "quick.slot10",
    label: "Quick slot 10",
    category: "Quick slots",
    combo: "Digit0",
  },

  {
    id: "organize.group",
    label: "Grouping",
    category: "Organize",
    combo: "KeyG",
  },
  {
    id: "organize.newSpaceFrom",
    label: "Convert to space",
    category: "Organize",
    combo: "KeyS",
  },
  {
    id: "organize.newSpace",
    label: "New space",
    category: "Organize",
    combo: "KeyN",
  },
  { id: "organize.rename", label: "Rename", category: "Organize", combo: "F2" },
  {
    id: "organize.delete",
    label: "Delete",
    category: "Organize",
    combo: "Delete",
  },

  { id: "clip.copy", label: "Copy", category: "Clipboard", combo: "Mod+KeyC" },
  { id: "clip.cut", label: "Cut", category: "Clipboard", combo: "Mod+KeyX" },
  {
    id: "clip.paste",
    label: "Paste",
    category: "Clipboard",
    combo: "Mod+KeyV",
  },
  {
    id: "clip.pasteLink",
    label: "Paste as link",
    category: "Clipboard",
    combo: "Mod+Shift+KeyV",
  },
  {
    id: "clip.duplicate",
    label: "Duplicate",
    category: "Clipboard",
    combo: "Mod+KeyD",
  },
  {
    id: "clip.duplicateLink",
    label: "Duplicate as link",
    category: "Clipboard",
    combo: "Mod+Shift+KeyD",
  },

  {
    id: "arrange.front",
    label: "Bring to front",
    category: "Arrange",
    combo: "Alt+ArrowUp",
  },
  {
    id: "arrange.back",
    label: "Send to back",
    category: "Arrange",
    combo: "Alt+ArrowDown",
  },

  {
    id: "arrange.grid",
    label: "Arrange as grid",
    category: "Arrange",
    combo: "Alt+KeyG",
  },
  {
    id: "arrange.row",
    label: "Arrange as row",
    category: "Arrange",
    combo: "Alt+KeyR",
  },
  {
    id: "arrange.column",
    label: "Arrange as column",
    category: "Arrange",
    combo: "Alt+KeyC",
  },

  {
    id: "nav.back",
    label: "Back one breadcrumb",
    category: "Navigation",
    combo: "Alt+Comma",
  },
  {
    id: "nav.forward",
    label: "Forward one breadcrumb",
    category: "Navigation",
    combo: "Alt+Period",
  },

  {
    id: "view.names",
    label: "Show or hide object names",
    category: "View",
    combo: "KeyI",
  },
  {
    id: "view.blur",
    label: "Blur while gliding",
    category: "View",
    combo: "Shift+KeyB",
  },
  {
    id: "view.fit",
    label: "Fit view (zoom all the way out, stay in the space)",
    category: "View",
    combo: "KeyF",
  },
  { id: "view.zoomIn", label: "Zoom in", category: "View", combo: "Equal" },
  { id: "view.zoomOut", label: "Zoom out", category: "View", combo: "Minus" },
  {
    id: "view.rotateLeft",
    label: "Rotate view left",
    category: "View",
    combo: "BracketLeft",
  },
  {
    id: "view.rotateRight",
    label: "Rotate view right",
    category: "View",
    combo: "BracketRight",
  },
  {
    id: "view.flipHorizontal",
    label: "Flip view horizontally",
    category: "View",
    combo: "Shift+KeyH",
  },
  {
    id: "view.flipVertical",
    label: "Flip view vertically",
    category: "View",
    combo: "Shift+KeyV",
  },
  {
    id: "view.resetTurn",
    label: "Reset view rotation and flip",
    category: "View",
    combo: "Shift+KeyR",
  },
  {
    id: "view.plainColors",
    label: "Plain colors (hide changed colors)",
    category: "View",
    combo: "Shift+KeyC",
  },
  {
    id: "view.search",
    label: "Search and filter",
    category: "View",
    combo: "Mod+KeyF",
  },
  {
    id: "view.newWindow",
    label: "New window",
    category: "View",
    combo: "Mod+Shift+KeyN",
  },
  {
    id: "view.focusSelection",
    label: "Focus selection",
    category: "View",
    combo: "Shift+KeyF",
  },
  {
    id: "view.pan",
    label: "Grab view (hold): drag to pan, scroll to rotate",
    category: "View",
    combo: "Space",
  },
  {
    id: "view.radialMenu",
    label: "Quick slots radial menu",
    category: "View",
    combo: "MouseMiddle",
  },
] as const satisfies readonly {
  id: string;
  label: string;
  category: Category;
  combo: string;
}[];

export type ShortcutId = (typeof DEFINITIONS)[number]["id"];

export const DEFAULTS = Object.fromEntries(
  DEFINITIONS.map((def) => [def.id, def.combo]),
) as Record<ShortcutId, string>;

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

const MODIFIER_CODES = new Set([
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
  "AltGraph",
]);

type ModifierEvent = Pick<
  KeyboardEvent,
  "altKey" | "ctrlKey" | "metaKey" | "shiftKey"
>;

export function modifiersOf(event: ModifierEvent): string[] {
  const mods: string[] = [];
  if (isMac ? event.metaKey : event.ctrlKey) mods.push("Mod");
  if (isMac && event.ctrlKey) mods.push("Ctrl");
  if (!isMac && event.metaKey) mods.push("Meta");
  if (event.altKey) mods.push("Alt");
  if (event.shiftKey) mods.push("Shift");
  return mods;
}

/** The combo for a key press, or null while only modifiers are down. */
export function eventToCombo(event: KeyboardEvent): string | null {
  if (!event.code || MODIFIER_CODES.has(event.code)) return null;

  return [...modifiersOf(event), event.code].join("+");
}

/** The combo for a mouse button press. */
export function mouseEventToCombo(event: MouseEvent): string | null {
  let button: string;

  switch (event.button) {
    case 0:
      button = "MouseLeft";
      break;
    case 1:
      button = "MouseMiddle";
      break;
    case 2:
      button = "MouseRight";
      break;
    case 3:
      button = "Mouse4";
      break;
    case 4:
      button = "Mouse5";
      break;
    default:
      if (event.button < 5) return null;
      button = `Mouse${event.button + 1}`;
  }

  return [...modifiersOf(event), button].join("+");
}

const COMBO = /^(?:(?:Mod|Ctrl|Meta|Alt|Shift)\+)*[A-Za-z0-9]+$/;

/** Whether a stored combo has a valid format. */
export function isCombo(value: string): boolean {
  return COMBO.test(value);
}

const KEY_LABELS: Record<string, string> = {
  Comma: ",",
  Period: ".",
  Slash: "/",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Minus: "-",
  Equal: "=",
  Backquote: "`",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc",
  Space: "Space",
  Enter: "Enter",
  Backspace: "Backspace",
  Delete: "Delete",
  MouseLeft: "Left Mouse",
  MouseMiddle: "Middle Mouse",
  MouseRight: "Right Mouse",
  Mouse4: "Mouse 4 (Back)",
  Mouse5: "Mouse 5 (Forward)",
};

function keyLabel(code: string): string {
  if (KEY_LABELS[code]) return KEY_LABELS[code];

  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1];

  const digit = /^Digit(\d)$/.exec(code);
  if (digit) return digit[1];

  const numpad = /^Numpad(.+)$/.exec(code);
  if (numpad) return `Num ${numpad[1]}`;

  return code;
}

export function modifierLabel(mod: string): string {
  if (mod === "Mod") return isMac ? "⌘" : "Ctrl";
  if (mod === "Alt") return isMac ? "⌥" : "Alt";
  if (mod === "Shift") return isMac ? "⇧" : "Shift";
  return mod;
}

/** Shown in Settings but not changeable. */
export const FIXED: { label: string; combos: string[]; display?: string }[] = [
  { label: "Return to Select, or leave the space", combos: ["Escape"] },
  { label: "Undo", combos: ["Mod+KeyZ"] },
  { label: "Redo", combos: ["Mod+Shift+KeyZ", "Mod+KeyY"] },
  { label: "Delete (alternate key)", combos: ["Backspace"] },
  { label: "Open Settings", combos: ["Mod+Comma"] },
  {
    label: "Drag to create a link",
    combos: [],
    display: `${modifierLabel("Alt")} + drag`,
  },
  {
    label: "Drag to make a copy",
    combos: [],
    display: `${modifierLabel("Mod")} + ${modifierLabel("Alt")} + drag`,
  },
];

/** A combo as people read it, for example "Ctrl + Shift + V". */
export function formatCombo(combo: string): string {
  const parts = combo.split("+");
  const code = parts[parts.length - 1];

  return [...parts.slice(0, -1).map(modifierLabel), keyLabel(code)].join(" + ");
}

/** The name of whatever already uses `combo`, or null if it is free. */
export function conflictFor(
  combo: string,
  id: ShortcutId,
  bindings: Record<ShortcutId, string>,
): string | null {
  for (const def of DEFINITIONS) {
    if (def.id !== id && bindings[def.id] === combo) {
      return def.label;
    }
  }

  for (const fixed of FIXED) {
    if (fixed.combos.includes(combo)) {
      return `${fixed.label} (fixed)`;
    }
  }

  return null;
}
