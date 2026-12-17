import { invoke, listen } from ".";
import type { Snapshot } from "../model/library";

/** What a backup file holds, read before anything is restored. */
export type BackupPreview = {
  /** Seconds since the Unix epoch. 0 for a plain zip from an early build. */
  createdAt: number;
  appVersion: string;
  formatVersion: number;
  projects: number;
  items: number;
  images: number;
  bytes: number;
  hasSettings: boolean;
  older: boolean;
};

/** Asks where to save, then writes a copy. Resolves to the file's path, or null if cancelled. */
export function exportLibrary(): Promise<string | null> {
  return invoke<string | null>("export_library");
}

/** Writes a backup to the backup folder now. Resolves to the file's path. */
export function backupNow(): Promise<string> {
  return invoke<string>("backup_now");
}

/** Asks for a backup file. Resolves to its path, or null if cancelled. */
export function pickBackupFile(): Promise<string | null> {
  return invoke<string | null>("pick_backup_file");
}

/** Checks a backup file and says what is in it. Rejects with a message if it cannot be used. */
export function inspectBackup(path: string): Promise<BackupPreview> {
  return invoke<BackupPreview>("inspect_backup", { path });
}

/** Replaces the library with the backup. Rejects, changing nothing, if anything is wrong. */
export function restoreBackup(path: string): Promise<Snapshot> {
  return invoke<Snapshot>("restore_backup", { path });
}

export function chooseBackupFolder(): Promise<string | null> {
  return invoke<string | null>("choose_backup_folder");
}

export function defaultBackupFolder(): Promise<string> {
  return invoke<string>("default_backup_folder");
}

/** A backup the system asked ProFlo to open, once. Null if there is none. */
export function takePendingOpen(): Promise<string | null> {
  return invoke<string | null>("take_pending_open");
}

export function onBackupError(
  callback: (message: string) => void,
): Promise<() => void> {
  return listen<string>("backup-error", (event) => callback(event.payload));
}

export function onBackupDone(callback: () => void): Promise<() => void> {
  return listen("backup-done", callback);
}

export function onBackupFileOpened(callback: () => void): Promise<() => void> {
  return listen("open-file", callback);
}

/** Erases the library after saving a safety copy. Rejects, changing nothing, on failure. */
export function resetAllData(): Promise<Snapshot> {
  return invoke<Snapshot>("reset_all_data");
}
