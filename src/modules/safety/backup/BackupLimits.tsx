import { useState } from "react";
import { useBackupUiStore } from "@/stores/backup/backupUi";
import { useSettingsStore } from "@/stores/settings/settings";

const KEEP_MAX = 10;

/** How many auto-saves to keep. Dragging previews; the value is saved when the thumb is let go. */
export default function BackupLimits() {
  const savedKeep = useSettingsStore((state) => state.settings.autoBackupKeep);
  const [draft, setDraft] = useState<number | null>(null);
  const keep = Math.min(KEEP_MAX, Math.max(1, savedKeep));
  const value = draft ?? keep;

  async function commit(count: number) {
    setDraft(null);
    if (count === keep) return;
    await useSettingsStore.getState().updateAndSave({ autoBackupKeep: count });
    await useBackupUiStore.getState().refresh();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="autosave-keep"
        className="flex items-baseline justify-between text-sm"
      >
        <span>Keep the last</span>
        <span className="font-medium">
          {value} auto-save{value === 1 ? "" : "s"}
        </span>
      </label>
      <input
        id="autosave-keep"
        type="range"
        className="w-full"
        min={1}
        max={KEEP_MAX}
        step={1}
        value={value}
        onChange={(event) => setDraft(Number(event.target.value))}
        onPointerUp={(event) => void commit(Number(event.currentTarget.value))}
        onKeyUp={(event) => void commit(Number(event.currentTarget.value))}
      />
    </div>
  );
}
