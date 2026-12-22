import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import {
  CLOCK_FORMATS,
  GRID_LEVEL_DEFAULT,
  GRID_LEVEL_MAX,
  GRID_LEVEL_MIN,
  type ClockFormat,
} from "@/domain/settings/settings";
import { usePlainColorsStore } from "@/stores/settings/plainColors";
import { useSettingsStore } from "@/stores/settings/settings";
import { useShortcutLabel } from "@/stores/ui/shortcuts";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

const CLOCK_LABELS: Record<ClockFormat, string> = {
  system: "System",
  "12h": "12-hour",
  "24h": "24-hour",
};

export default function ViewSettings() {
  const settings = useSettingsStore((state) => state.settings);
  const plain = usePlainColorsStore((state) => state.on);
  const plainKey = useShortcutLabel("view.plainColors");

  return (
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
                {settings.gridLevel === GRID_LEVEL_DEFAULT ? " · standard" : ""}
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
              variant={settings.clockFormat === format ? "secondary" : "ghost"}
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
  );
}
