import { useEffect, useState } from "react";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { askReset, askRestore } from "@/features/backup/restore";
import { timeAgo } from "@/features/dashboard/format";
import { chooseBackupFolder, defaultBackupFolder } from "@/ipc/backup";
import { lastBackupTime } from "@/ipc/dashboard";
import {
  AUTO_BACKUP_KEEP,
  AUTO_BACKUP_MINUTES,
  type Settings,
} from "@/model/settings";
import { useDashboardStore } from "@/stores/dashboard";
import { useLibraryStore } from "@/stores/library";
import { useSettingsStore } from "@/stores/settings";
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

/** Back up, restore, and the auto-backup choices. This is the only place they live. */
export default function LibrarySection() {
  const settings = useSettingsStore((state) => state.settings);
  const backupVersion = useDashboardStore((state) => state.backupVersion);
  const [last, setLast] = useState<number | null | undefined>(undefined);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [defaultFolder, setDefaultFolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    lastBackupTime()
      .then((time) => {
        if (!live) return;
        setLast(time);
        setNow(Math.floor(Date.now() / 1000));
      })
      .catch(() => {
        if (live) setLast(null);
      });
    return () => {
      live = false;
    };
  }, [backupVersion]);

  useEffect(() => {
    defaultBackupFolder()
      .then(setDefaultFolder)
      .catch(() => setDefaultFolder(""));
  }, []);

  function update(patch: Partial<Settings>) {
    useSettingsStore.getState().update(patch);
  }

  async function backUpNow() {
    setBusy(true);
    setMessage(null);
    const path = await useLibraryStore.getState().backUpNow();
    setBusy(false);
    if (path) {
      setMessage(`Backup saved to ${path}`);
      useDashboardStore.getState().noteBackup();
    } else {
      setMessage(useLibraryStore.getState().error);
    }
  }

  async function saveCopy() {
    setBusy(true);
    setMessage(null);
    useLibraryStore.setState({ error: null });
    const path = await useLibraryStore.getState().exportLibrary();
    setBusy(false);
    if (path) {
      setMessage(`Backup saved to ${path}`);
      useDashboardStore.getState().noteBackup();
    } else {
      setMessage(useLibraryStore.getState().error);
    }
  }

  async function chooseFolder() {
    try {
      const folder = await chooseBackupFolder();
      if (folder) update({ backupFolder: folder });
    } catch (error) {
      setMessage(String(error));
    }
  }

  const lastText =
    last === undefined
      ? "…"
      : last === null
        ? "No backup yet."
        : `Last backup ${timeAgo(last, now)} (${new Date(last * 1000).toLocaleString()}).`;

  const minuteOptions: number[] = (
    AUTO_BACKUP_MINUTES as readonly number[]
  ).includes(settings.autoBackupMinutes)
    ? [...AUTO_BACKUP_MINUTES]
    : [...AUTO_BACKUP_MINUTES, settings.autoBackupMinutes].sort(
        (a, b) => a - b,
      );
  const keepOptions: number[] = (
    AUTO_BACKUP_KEEP as readonly number[]
  ).includes(settings.autoBackupKeep)
    ? [...AUTO_BACKUP_KEEP]
    : [...AUTO_BACKUP_KEEP, settings.autoBackupKeep].sort((a, b) => a - b);
  const folder = settings.backupFolder || defaultFolder;

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Backup and restore">
        <SettingRow
          title="Back up now"
          description={`Saves your whole library, its images and your settings to the backup folder. ${lastText}`}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void backUpNow()}
          >
            Back up now
          </Button>
        </SettingRow>
        <SettingRow
          title="Save a copy"
          description="Saves a backup to a place you choose, such as a USB drive."
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void saveCopy()}
          >
            Save a copy…
          </Button>
        </SettingRow>
        <SettingRow
          title="Restore"
          description="Replaces your whole library with a backup. You see what the file holds first, and a safety copy of the current library is saved."
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void askRestore()}
          >
            Restore…
          </Button>
        </SettingRow>
      </Subsection>
      <Subsection title="Automatic backups">
        <SettingRow
          title="Auto-backup"
          description="Copies your library to the backup folder in the background, only when something has changed."
        >
          <Switch
            checked={settings.autoBackup}
            label="Auto-backup"
            onCheckedChange={(checked) => update({ autoBackup: checked })}
          />
        </SettingRow>
        <SettingRow title="How often">
          <select
            aria-label="Auto-backup interval"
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
        <SettingRow
          title="Backups to keep"
          description="The oldest auto-backups are deleted. Copies you save yourself are never deleted."
        >
          <select
            aria-label="Number of auto-backups to keep"
            className={SELECT}
            disabled={!settings.autoBackup}
            value={settings.autoBackupKeep}
            onChange={(event) =>
              update({ autoBackupKeep: Number(event.target.value) })
            }
          >
            {keepOptions.map((count) => (
              <option key={count} value={count}>
                Newest {count}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow
          title="Backup folder"
          description="This setting stays on this computer. A restored backup never changes it."
        >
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
      </Subsection>

      <Subsection title="Reset">
        <SettingRow
          title="Reset all data"
          description="Deletes your whole library and settings and starts ProFlo as if new. A safety copy is saved first. This cannot be undone."
          keywords="delete erase wipe clear start over"
        >
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={busy}
            onClick={askReset}
          >
            Reset all data…
          </Button>
        </SettingRow>
      </Subsection>

      <p
        aria-live="polite"
        className="text-muted-foreground min-h-5 text-sm wrap-break-word"
      >
        {message}
      </p>
    </div>
  );
}
