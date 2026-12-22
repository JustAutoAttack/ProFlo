import { useEffect } from "react";
import { useFocusStore } from "@/stores/ui/focus";
import {
  ctaCss,
  customAccentCss,
} from "@/modules/personalization/appearance/iconAccent";
import { useIconPaletteStore } from "@/modules/personalization/appearance/iconPalette";
import { usePlainColorsStore } from "@/stores/settings/plainColors";
import { useSettingsStore } from "@/stores/settings/settings";

const CTA_STYLE_ID = "proflo-cta";
const CUSTOM_STYLE_ID = "proflo-custom-accent";
const DEFAULT_CUSTOM = "#3b82f6";

/**
 * Samples the app icon once and gives every call-to-action its color, and writes the custom
 * accent. The stylesheet's colors stay as the fallback. The custom accent is off while Plain
 * colors turns it off, and while focus mode is on with its accent option. Renders nothing.
 */
export default function IconAccentSync() {
  const palette = useIconPaletteStore((state) => state.palette);
  const custom = useSettingsStore((state) => state.settings.accentColor);
  const plainAccent = useSettingsStore((state) => state.settings.plainAccent);
  const plain = usePlainColorsStore((state) => state.on);
  const focusOff = useFocusStore((state) => state.on && state.disableAccent);
  const accentOff = (plain && plainAccent) || focusOff;

  useEffect(() => {
    void useIconPaletteStore.getState().load();
  }, []);

  useEffect(() => {
    if (!palette) return;
    const style = document.createElement("style");
    style.id = CTA_STYLE_ID;
    style.textContent = ctaCss(palette);
    document.head.appendChild(style);
    return () => style.remove();
  }, [palette]);

  useEffect(() => {
    if (accentOff) return;
    const style = document.createElement("style");
    style.id = CUSTOM_STYLE_ID;
    style.textContent = customAccentCss(custom || DEFAULT_CUSTOM);
    document.head.appendChild(style);
    return () => style.remove();
  }, [custom, accentOff]);

  return null;
}
