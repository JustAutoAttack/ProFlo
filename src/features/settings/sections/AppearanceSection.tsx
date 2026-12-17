import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import ColorCircle from "@/components/ColorCircle";
import { useShortcutLabel } from "@/features/shortcuts/store";
import {
  CLOCK_FORMATS,
  GRID_LEVEL_DEFAULT,
  GRID_LEVEL_MAX,
  GRID_LEVEL_MIN,
  type AccentChoice,
  type ClockFormat,
  type ThemeChoice,
} from "@/model/settings";
import { THUMB_LAYOUTS, type ThumbLayoutChoice } from "@/model/thumbnailMode";
import { usePlainColorsStore } from "@/stores/plainColors";
import { useSettingsStore } from "@/stores/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const CLOCK_LABELS: Record<ClockFormat, string> = {
  system: "System",
  "12h": "12-hour",
  "24h": "24-hour",
};

/** The icon's colors all the way round. Shown on Custom: pick any color. */
const ICON_GRADIENT =
  "conic-gradient(from 225deg, #FF713D, #FFD84D, #B7F05B, #38E8B5, #00E5E8, #168BFA, #7625F5, #D817E9, #FA326F, #FF713D)";

const ACCENT_OPTIONS: { value: AccentChoice; label: string }[] = [
  { value: "neutral", label: "Neutral" },
  { value: "custom", label: "Custom" },
];

const ITEM_COLORS = [
  { key: "textColor", title: "Default text color", builtIn: "#111827" },
  { key: "textFill", title: "Default text fill", builtIn: "#fef3c7" },
  { key: "textOutline", title: "Default text outline", builtIn: "#111827" },
  { key: "strokeColor", title: "Default stroke color", builtIn: "#111827" },
] as const;

const THUMB_LABELS: Record<ThumbLayoutChoice, string> = {
  preserve: "Preserve",
  arrange: "Auto-arrange",
  images: "Use images",
};

/** A color circle with a Reset. An empty value means the built-in default. */
function ColorChoice({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <ColorCircle
        label={label}
        value={value || placeholder}
        onChange={onChange}
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange("")}
        >
          Reset
        </Button>
      ) : (
        <span className="text-muted-foreground text-xs">Default</span>
      )}
    </div>
  );
}

export default function AppearanceSection() {
  const theme = useSettingsStore((state) => state.settings.theme);
  const accent = useSettingsStore((state) => state.settings.accent);
  const spaceBackground = useSettingsStore(
    (state) => state.settings.spaceBackground,
  );
  const spaceBorder = useSettingsStore((state) => state.settings.spaceBorder);
  const settings = useSettingsStore((state) => state.settings);
  const plain = usePlainColorsStore((state) => state.on);
  const plainKey = useShortcutLabel("view.plainColors");

  const shownAccent: AccentChoice = accent;

  return (
    <div className="flex flex-col gap-8">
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
      <Subsection title="Default colors">
        <SettingRow
          title="Default space color"
          description="The canvas color of every space that has no color of its own. Spaces with a color you chose keep it."
        >
          <ColorChoice
            label="Default space color"
            value={spaceBackground}
            placeholder="#efefef"
            onChange={(color) =>
              useSettingsStore.getState().update({ spaceBackground: color })
            }
          />
        </SettingRow>
        <SettingRow
          title="Default frame color"
          description="The frame color of every space that has no frame color of its own."
        >
          <ColorChoice
            label="Default frame color"
            value={spaceBorder}
            placeholder="#b3b3b3"
            onChange={(color) =>
              useSettingsStore.getState().update({ spaceBorder: color })
            }
          />
        </SettingRow>
        {ITEM_COLORS.map(({ key, title, builtIn }) => (
          <SettingRow
            key={key}
            title={title}
            description="Used wherever the built-in color has not been changed."
          >
            <ColorChoice
              label={title}
              value={settings[key]}
              placeholder={builtIn}
              onChange={(color) =>
                useSettingsStore.getState().update({ [key]: color })
              }
            />
          </SettingRow>
        ))}
      </Subsection>
      <Subsection title="Thumbnails">
        <SettingRow
          title="Default thumbnail"
          description="How a space's preview is made when you have not chosen for that space."
        >
          <select
            aria-label="Default thumbnail"
            className="bg-background rounded-md border px-2 py-1 text-sm"
            value={settings.defaultThumbnail}
            onChange={(event) =>
              useSettingsStore.getState().update({
                defaultThumbnail: event.target.value as ThumbLayoutChoice,
              })
            }
          >
            {THUMB_LAYOUTS.map((layout) => (
              <option key={layout} value={layout}>
                {THUMB_LABELS[layout]}
              </option>
            ))}
          </select>
        </SettingRow>
      </Subsection>
      <Subsection title="View">
        <SettingRow
          title="Show grid"
          description="The faint grid lines on the canvas."
          keywords="lines background"
        >
          <Switch
            checked={settings.showGrid}
            label="Show grid"
            onCheckedChange={(checked) =>
              useSettingsStore.getState().update({ showGrid: checked })
            }
          />
        </SettingRow>
        {settings.showGrid && (
          <SettingRow
            title="Grid density"
            description="5 is the standard grid, in the middle. 0 has almost no lines and 10 is very fine."
          >
            <div className="flex w-64 flex-col gap-1">
              <input
                type="range"
                min={GRID_LEVEL_MIN}
                max={GRID_LEVEL_MAX}
                step={1}
                value={settings.gridLevel}
                aria-label="Grid density"
                aria-valuetext={`Level ${settings.gridLevel} of ${GRID_LEVEL_MAX}`}
                className="w-full accent-[var(--dock-accent)]"
                onChange={(event) =>
                  useSettingsStore.getState().update({
                    gridLevel: Number(event.target.value),
                  })
                }
              />
              <div className="text-muted-foreground flex justify-between text-xs">
                <span>Sparse</span>
                <span>
                  {settings.gridLevel}
                  {settings.gridLevel === GRID_LEVEL_DEFAULT
                    ? " · standard"
                    : ""}
                </span>
                <span>Dense</span>
              </div>
            </div>
          </SettingRow>
        )}
        <SettingRow
          title="Clock format"
          description="How the time shows at the bottom right. System follows your computer's region."
          keywords="time 12 hour 24 hour am pm"
        >
          <div
            role="group"
            aria-label="Clock format"
            className="flex items-center gap-0.5 rounded-lg border bg-muted/30 p-0.5"
          >
            {CLOCK_FORMATS.map((format) => (
              <Button
                key={format}
                type="button"
                size="sm"
                variant={
                  settings.clockFormat === format ? "secondary" : "ghost"
                }
                aria-pressed={settings.clockFormat === format}
                className="h-8 px-3 hover:bg-transparent"
                onClick={() =>
                  useSettingsStore.getState().update({ clockFormat: format })
                }
              >
                {CLOCK_LABELS[format]}
              </Button>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          title="Plain colors"
          description={`Shows everything in its default color and hides the colors you changed, for a distraction-free view. Nothing is edited or saved, and it is off again next launch. Shortcut: ${plainKey}.`}
        >
          <Switch
            checked={plain}
            label="Plain colors"
            onCheckedChange={(checked) =>
              usePlainColorsStore.getState().set(checked)
            }
          />
        </SettingRow>
        <SettingRow
          title="Plain colors also turns off the accent"
          description="While Plain colors is on, controls and selection use the neutral look instead of your accent."
        >
          <Switch
            checked={settings.plainAccent}
            label="Plain colors also turns off the accent"
            onCheckedChange={(checked) =>
              useSettingsStore.getState().update({ plainAccent: checked })
            }
          />
        </SettingRow>
      </Subsection>
    </div>
  );
}
