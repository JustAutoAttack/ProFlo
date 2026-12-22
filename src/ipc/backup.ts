import { invoke, listen } from ".";
import type { BackupBlocked, BackupStatus } from "@/domain/backup/backupStatus";
import type { Snapshot } from "@/domain/library/library";
import type { BackupRow } from "@/domain/backup/backupRows";

/** What a backup file holds, read before anything is restored. */
export type BackupPreview = {
  /** Seconds since the Unix epoch. */
  createdAt: number;
  appVersion: string;
  formatVersion: number;
  projects: number;
  items: number;
  images: number;
  bytes: number;
  hasSettings: boolean;
};

/** Asks where to save, then writes a copy. Resolves to the file's path, or null if cancelled. */
export function exportLibrary(): Promise<string | null> {
  return invoke<string | null>("export_library");
}

/** Why a save into the history was made. */
export type SaveKind = "manual" | "preUpdate";

/** Saves into the backup folder's history now. Resolves to the file's path. */
export function backupNow(kind?: SaveKind): Promise<string> {
  return invoke<string>("backup_now", { kind: kind ?? null });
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

/** A save into the Vault began. `kind` is "auto", "manual", "pre-update" and so on. */
export function onBackupStarted(
  callback: (kind: string) => void,
): Promise<() => void> {
  return listen<{ kind: string }>("backup-started", (event) =>
    callback(event.payload.kind),
  );
}

/** Images copied so far while a save is being written. */
export function onBackupProgress(
  callback: (done: number, total: number) => void,
): Promise<() => void> {
  return listen<{ done: number; total: number }>("backup-progress", (event) =>
    callback(event.payload.done, event.payload.total),
  );
}

export function onBackupFileOpened(callback: () => void): Promise<() => void> {
  return listen("open-file", callback);
}

/** What the Vault holds against its limits, and whether its folder is there. */
export function getBackupStatus(): Promise<BackupStatus> {
  return invoke<BackupStatus>("backup_status");
}

/** A backup could not fit under the limit. Nothing was written and nothing was deleted. */
export function onBackupBlocked(
  callback: (blocked: BackupBlocked) => void,
): Promise<() => void> {
  return listen<BackupBlocked>("backup-blocked", (event) =>
    callback(event.payload),
  );
}

/** Erases the library after saving a safety copy. Rejects, changing nothing, on failure. */
export function resetAllData(): Promise<Snapshot> {
  return invoke<Snapshot>("reset_all_data");
}

/** Every backup in the Vault, newest first. Empty when the drive is not connected. */
export function listBackups(): Promise<BackupRow[]> {
  return invoke<BackupRow[]>("list_backups");
}

/** Pinned backups are never pruned. */
export function pinBackup(name: string, pinned: boolean): Promise<void> {
  return invoke<void>("pin_backup", { name, pinned });
}

/** Deletes one backup, and the images no other backup uses. Rejects if it cannot be done. */
export function deleteBackup(name: string): Promise<void> {
  return invoke<void>("delete_backup", { name });
}

/** Checks that a backup opens and every image it needs is in the pool. Rejects with why not. */
export function verifyBackup(name: string): Promise<void> {
  return invoke<void>("verify_backup", { name });
}

/** Shows a backup in the system file manager, or with no name, opens the backup folder. */
export function revealBackup(name?: string): Promise<void> {
  return invoke<void>("reveal_backup", { name: name ?? null });
}
