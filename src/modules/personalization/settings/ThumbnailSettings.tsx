import {
  THUMB_LAYOUTS,
  type ThumbLayoutChoice,
} from "@/domain/settings/thumbnailMode";
import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "./SettingRow";
import Subsection from "./Subsection";

const THUMB_LABELS: Record<ThumbLayoutChoice, string> = {
  preserve: "Preserve",
  arrange: "Auto-arrange",
  images: "Use images",
};

export default function ThumbnailSettings() {
  const settings = useSettingsStore((state) => state.settings);

  return (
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
  );
}
