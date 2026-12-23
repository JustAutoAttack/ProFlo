import { useEffect, useState } from "react";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { chooseBackupFolder, defaultBackupFolder } from "@/ipc/backup";
import { AUTO_BACKUP_MINUTES, type Settings } from "@/domain/settings/settings";
import { openBackupManager } from "@/stores/backup/backupUi";
import { pushEvent } from "@/stores/ui/feed";
import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

const SELECT =
  "bg-background focus:ring-ring rounded border px-2 py-1.5 text-sm outline-none focus:ring-1 disabled:opacity-50";

function intervalLabel(minutes: number): string {
  if (minutes === 60) return "Every hour";
  if (minutes === 1440) return "Every day";
  if (minutes % 60 === 0) return `Every ${minutes / 60} hours`;
  return `Every ${minutes} minutes`;
}

/** Auto-save preferences. Everything about what is stored lives in the storage manager. */
export default function LibrarySection() {
  const settings = useSettingsStore((state) => state.settings);
  const [defaultFolder, setDefaultFolder] = useState("");

  useEffect(() => {
    defaultBackupFolder()
      .then(setDefaultFolder)
      .catch(() => setDefaultFolder(""));
  }, []);

  function update(patch: Partial<Settings>) {
    useSettingsStore.getState().update(patch);
  }

  async function chooseFolder() {
    try {
      const folder = await chooseBackupFolder();
      if (folder) update({ backupFolder: folder });
    } catch (error) {
      pushEvent(String(error), "error");
    }
  }

  const minuteOptions: number[] = (
    AUTO_BACKUP_MINUTES as readonly number[]
  ).includes(settings.autoBackupMinutes)
    ? [...AUTO_BACKUP_MINUTES]
    : [...AUTO_BACKUP_MINUTES, settings.autoBackupMinutes].sort(
        (a, b) => a - b,
      );
  const folder = settings.backupFolder || defaultFolder;

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Auto-saves">
        <SettingRow
          title="Auto-save"
          keywords="auto-backup automatic backup snapshot restore point"
        >
          <Switch
            checked={settings.autoBackup}
            label="Auto-save"
            onCheckedChange={(checked) => update({ autoBackup: checked })}
          />
        </SettingRow>
        <SettingRow title="How often">
          <select
            aria-label="Auto-save interval"
            className={SELECT}
            disabled={!settings.autoBackup}
            value={settings.autoBackupMinutes}
            onChange={(event) =>
              update({ autoBackupMinutes: Number(event.target.value) })
            }
          >
            {minuteOptions.map((minutes) => (
              <option key={minutes} value={minutes}>
                {intervalLabel(minutes)}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow title="Folder" keywords="backup folder location drive">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void chooseFolder()}
            >
              Choose…
            </Button>
            {settings.backupFolder && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => update({ backupFolder: "" })}
              >
                Use default
              </Button>
            )}
          </div>
        </SettingRow>
        <p className="text-muted-foreground text-xs break-all select-text">
          {folder}
          {!settings.backupFolder && folder ? " (default)" : ""}
        </p>
        <SettingRow
          title="Storage"
          keywords="limit size disk manage backups save copy export restore reset delete cache trash"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openBackupManager}
          >
            Manage…
          </Button>
        </SettingRow>
      </Subsection>
    </div>
  );
}
