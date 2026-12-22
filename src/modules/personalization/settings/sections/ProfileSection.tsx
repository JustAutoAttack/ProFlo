import { useState } from "react";
import { MAX_PROFILE_NAME } from "@/domain/settings/settings";
import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

export default function ProfileSection() {
  const name = useSettingsStore((state) => state.settings.profileName);
  const [text, setText] = useState<string | null>(null);

  function commit() {
    if (text !== null && text.trim() !== name) {
      useSettingsStore.getState().update({ profileName: text.trim() });
    }
    setText(null);
  }

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="You">
        <SettingRow
          title="Name"
          description="A label for you, not an account. It shows on the Dashboard. A fuller profile will come later."
        >
          <input
            value={text ?? name}
            maxLength={MAX_PROFILE_NAME}
            placeholder="Your name"
            aria-label="Profile name"
            className="bg-background focus:ring-ring w-48 rounded border px-2 py-1.5 text-sm outline-none focus:ring-1"
            onChange={(event) => setText(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              else if (event.key === "Escape") {
                setText(null);
                event.currentTarget.blur();
              }
            }}
          />
        </SettingRow>
      </Subsection>
    </div>
  );
}
