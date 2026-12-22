import { DEFAULT_TEXT } from "@/domain/canvas/annotations";
import { usePlainColorsStore } from "@/stores/settings/plainColors";
import { useSettingsStore } from "@/stores/settings/settings";

const BUILT_IN_STROKE = "#111827";

/**
 * The color to draw for a stored one. A stored built-in color counts as "not chosen", so it
 * follows the default from Settings. Plain colors shows the default for everything.
 */
export function useDefaultColors() {
  const plain = usePlainColorsStore((state) => state.on);
  const text = useSettingsStore((state) => state.settings.textColor);
  const fill = useSettingsStore((state) => state.settings.textFill);
  const outline = useSettingsStore((state) => state.settings.textOutline);
  const stroke = useSettingsStore((state) => state.settings.strokeColor);
  const pick = (stored: string, builtIn: string, chosen: string) =>
    plain || stored.toLowerCase() === builtIn ? chosen || builtIn : stored;
  return {
    text: (stored: string) => pick(stored, DEFAULT_TEXT.color, text),
    fill: (stored: string) => pick(stored, DEFAULT_TEXT.fill, fill),
    outline: (stored: string) => pick(stored, DEFAULT_TEXT.stroke, outline),
    stroke: (stored: string) => pick(stored, BUILT_IN_STROKE, stroke),
  };
}
