/** What the Vault holds against its limits, as the backend reports it. */
export type BackupStatus = {
  folder: string;
  /** False when the backup drive is not connected. */
  available: boolean;
  /** The restore point files only. This is what the limit counts. */
  used: number;
  limit: number;
  target: number;
  keep: number;
  snapshots: number;
  /** Restore points that do not open. They are never deleted. */
  unreadable: number;
  /** Seconds since the epoch, 0 for never. */
  lastBackup: number;
  /** The images restore points use, stored once and shared. Not counted by the limit. */
  poolBytes: number;
  /** The newest regular restore point's own size. */
  newestBytes: number;
  /** The restore points are on the same drive as the library. */
  sameDrive: boolean;
};

/** Sent when a save could not fit under the limit. Nothing was written or deleted. */
export type BackupBlocked = {
  needed: number;
  limit: number;
  message: string;
};

/** The meter turns warm once the restore points hold this much of their limit. */
export const NEAR_LIMIT = 0.9;

export type MeterState =
  "normal" | "overTarget" | "nearLimit" | "unavailable" | "blocked";

/** The worst thing that is true wins: a save that cannot fit, then a missing drive. */
export function meterState(
  status: BackupStatus,
  blocked: BackupBlocked | null,
): MeterState {
  if (blocked) return "blocked";
  if (!status.available) return "unavailable";
  if (status.limit > 0 && status.used >= status.limit * NEAR_LIMIT) {
    return "nearLimit";
  }
  if (status.used > status.target) return "overTarget";
  return "normal";
}

/** How full the restore points are against their limit, 0 to 1. */
export function meterFraction(status: BackupStatus): number {
  if (status.limit <= 0) return 0;
  return Math.min(1, Math.max(0, status.used / status.limit));
}

/** Everything the Vault takes on disk: restore point files plus the images they use. */
export function totalBytes(status: BackupStatus): number {
  return Math.max(0, status.used) + Math.max(0, status.poolBytes);
}
