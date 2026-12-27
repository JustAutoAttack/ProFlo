import { useEffect } from "react";
import { useLookStore } from "@/stores/settings/look";
import { usePlainColorsStore } from "@/stores/settings/plainColors";
import { useSettingsStore } from "@/stores/settings/settings";

/** Hands the default colors and the Plain colors switch to the canvas. Renders nothing. */
export default function LookSync() {
  const background = useSettingsStore(
    (state) => state.settings.spaceBackground,
  );
  const border = useSettingsStore((state) => state.settings.spaceBorder);
  const grid = useSettingsStore((state) => state.settings.gridColor);
  const plain = usePlainColorsStore((state) => state.on);

  useEffect(() => {
    useLookStore.getState().setLook({
      plain,
      spaceBackground: background || null,
      spaceBorder: border || null,
      gridColor: grid || null,
    });
  }, [plain, background, border, grid]);

  return null;
}
