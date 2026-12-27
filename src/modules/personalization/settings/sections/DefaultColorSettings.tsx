import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";
import ColorChoice from "./ColorChoice";

const ITEM_COLORS = [
  { key: "textColor", title: "Default text color", builtIn: "#111827" },
  { key: "textFill", title: "Default text fill", builtIn: "#fef3c7" },
  { key: "textOutline", title: "Default text outline", builtIn: "#111827" },
  { key: "strokeColor", title: "Default stroke color", builtIn: "#111827" },
] as const;

export default function DefaultColorSettings() {
  const spaceBackground = useSettingsStore(
    (state) => state.settings.spaceBackground,
  );
  const spaceBorder = useSettingsStore((state) => state.settings.spaceBorder);
  const gridColor = useSettingsStore((state) => state.settings.gridColor);
  const settings = useSettingsStore((state) => state.settings);

  return (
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
        title="Default grid color"
        description="The grid line color of every space that has no grid color of its own. When not set, the grid adjusts to suit each canvas."
      >
        <ColorChoice
          label="Default grid color"
          value={gridColor}
          placeholder="#dcdcdc"
          onChange={(color) =>
            useSettingsStore.getState().update({ gridColor: color })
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
  );
}
