import { DEFINITIONS, FIXED, formatCombo } from "@/model/shortcuts/registry";

/** The default shortcuts, as plain text. Settings shows the live, editable list instead. */
export const SHORTCUTS: { keys: string; action: string }[] = [
  ...DEFINITIONS.map((def) => ({
    keys: formatCombo(def.combo),
    action: def.label,
  })),
  ...FIXED.map((fixed) => ({
    keys:
      fixed.display ??
      fixed.combos.map((combo) => formatCombo(combo)).join(" or "),
    action: fixed.label,
  })),
];

export function modifierName(): string {
  return /Mac|iPhone|iPad/.test(navigator.platform) ? "âŒ˜" : "Ctrl";
}
