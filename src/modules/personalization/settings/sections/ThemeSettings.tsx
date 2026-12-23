import { Button } from "@/components/ui/button";
import {
  type AccentChoice,
  type ThemeChoice,
} from "@/domain/settings/settings";
import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";
import ColorChoice from "./ColorChoice";

const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** The icon's colors all the way round. Shown on Custom: pick any color. */
const ICON_GRADIENT =
  "conic-gradient(from 225deg, #FF713D, #FFD84D, #B7F05B, #38E8B5, #00E5E8, #168BFA, #7625F5, #D817E9, #FA326F, #FF713D)";

const ACCENT_OPTIONS: { value: AccentChoice; label: string }[] = [
  { value: "neutral", label: "Neutral" },
  { value: "custom", label: "Custom" },
];

export default function ThemeSettings() {
  const theme = useSettingsStore((state) => state.settings.theme);
  const accent = useSettingsStore((state) => state.settings.accent);
  const settings = useSettingsStore((state) => state.settings);

  const shownAccent: AccentChoice = accent;

  return (
    <Subsection title="Theme and accent">
      <SettingRow
        title="Theme"
        description="System follows your operating system's light or dark setting."
      >
        <div
          role="group"
          aria-label="Theme"
          className="flex items-center gap-0.5 rounded-lg border bg-muted/30 p-0.5"
        >
          {THEME_OPTIONS.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={theme === option.value ? "secondary" : "ghost"}
              aria-pressed={theme === option.value}
              className="h-8 px-3 hover:bg-transparent"
              onClick={() =>
                useSettingsStore.getState().update({ theme: option.value })
              }
            >
              {option.label}
            </Button>
          ))}
        </div>
      </SettingRow>
      <SettingRow
        title="Accent"
        description="Colors the controls and selection. The canvas stays quiet either way."
      >
        <div
          role="group"
          aria-label="Accent"
          className="flex items-center gap-0.5 rounded-lg border bg-muted/30 p-0.5"
        >
          {ACCENT_OPTIONS.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={shownAccent === option.value ? "secondary" : "ghost"}
              aria-pressed={shownAccent === option.value}
              className="h-8 gap-2 px-3 hover:bg-transparent"
              onClick={() =>
                useSettingsStore.getState().update({ accent: option.value })
              }
            >
              {option.value === "custom" ? (
                <span
                  aria-hidden
                  className="size-3.5 rounded-full"
                  style={{ background: ICON_GRADIENT }}
                />
              ) : (
                <span
                  aria-hidden
                  className="bg-muted-foreground/40 size-3.5 rounded-full border"
                />
              )}
              {option.label}
            </Button>
          ))}
        </div>
      </SettingRow>
      {shownAccent === "custom" && (
        <SettingRow
          title="Accent color"
          description="The color of controls and selection."
        >
          <ColorChoice
            label="Accent color"
            value={settings.accentColor}
            placeholder="#3b82f6"
            onChange={(color) =>
              useSettingsStore.getState().update({ accentColor: color })
            }
          />
        </SettingRow>
      )}
    </Subsection>
  );
}
