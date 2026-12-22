/** What kind of history entry a row is. Safety copies are made before a restore or a reset. */
export type BackupKind =
  "auto" | "manual" | "preUpdate" | "beforeRestore" | "beforeReset";

export const BACKUP_KINDS: readonly BackupKind[] = [
  "auto",
  "manual",
  "preUpdate",
  "beforeRestore",
  "beforeReset",
];

/** One entry in the version history, as the manager lists it. */
export type BackupRow = {
  name: string;
  /** Full path: hand it to `askRestore`. */
  path: string;
  kind: BackupKind;
  /** Seconds since the epoch. */
  createdAt: number;
  bytes: number;
  pinned: boolean;
  /** False when the file does not open. ProFlo never deletes such a file. */
  readable: boolean;
  projects: number;
  items: number;
  images: number;
};

export const KIND_LABEL: Record<BackupKind, string> = {
  auto: "Automatic",
  manual: "Saved by you",
  preUpdate: "Before update",
  beforeRestore: "Before a restore",
  beforeReset: "Before a reset",
};

/** Safety copies have their own retention (the newest two of each kind). */
export function isSafety(kind: BackupKind): boolean {
  return kind === "beforeRestore" || kind === "beforeReset";
}
