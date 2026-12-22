import type { BackupRow } from "./backupRows";
import {
  MAX_BACKUP_LIMIT_MB,
  MIN_BACKUP_LIMIT_MB,
} from "@/domain/settings/settings";

export const MB = 1024 * 1024;
export const GB = 1024 * MB;

/** Restore points trim down to this share of the limit. */
export const DEFAULT_TARGET_SHARE = 0.8;

/** A little room above two restore points, so a save is never a tight fit. */
export const LIMIT_HEADROOM = 4 * MB;

/**
 * The target for a limit: 80% of it, but never below what a save needs, and never above the
 * limit itself. The person only ever chooses the limit.
 */
export function targetFor(limitMb: number, neededMb: number): number {
  return Math.min(
    limitMb,
    Math.max(Math.floor(limitMb * DEFAULT_TARGET_SHARE), neededMb),
  );
}

/**
 * The least a limit can be and still let a save happen: the last good restore point, the one
 * being written, and a little headroom. The images are not counted here.
 */
export function minLimitBytes(snapshotBytes: number): number {
  return 2 * snapshotBytes + LIMIT_HEADROOM;
}

export function bytesToMb(bytes: number): number {
  return Math.ceil(bytes / MB);
}

export function roundUp(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

/** The slider's track, in MB. */
export type Scale = { max: number; step: number };

/** The track is wide enough to move in either direction. It grows after a larger limit is saved. */
export function sliderScale(minMb: number, limitMb: number): Scale {
  const wanted = Math.max(minMb * 8, limitMb * 2, 512);
  const step = wanted > 4096 ? 64 : 8;
  const max = Math.min(MAX_BACKUP_LIMIT_MB, roundUp(wanted, step));
  return { max, step };
}

/** The lowest value the slider can take, in MB. */
export function sliderFloor(minMb: number, scale: Scale): number {
  return Math.min(
    scale.max,
    Math.max(MIN_BACKUP_LIMIT_MB, roundUp(minMb, scale.step)),
  );
}

export type Outlook = {
  /** Restore points that fit under the limit at once. */
  fits: number;
  /** Held in steady state: one fewer than fit, because the next is written first. */
  keeps: number;
  /** What the folder holds while the next one is being written. */
  holds: number;
};

/** What a limit allows. Null until there is a restore point to measure. */
export function limitOutlook(
  limitBytes: number,
  snapshotBytes: number,
  keep: number,
): Outlook | null {
  if (snapshotBytes <= 0) return null;
  const fits = Math.max(0, Math.floor(limitBytes / snapshotBytes));
  const keeps = Math.min(Math.max(0, fits - 1), keep);
  return { fits, keeps, holds: keeps > 0 ? keeps + 1 : 0 };
}

export type RemovalInput = {
  used: number;
  target: number;
  limit: number;
  keep: number;
  /** The size of the next restore point, which must fit under the limit. */
  snapshotBytes: number;
};

/**
 * About what the next save would remove under these limits: the oldest unpinned automatic
 * restore points, never the newest. It only previews: nothing is deleted.
 */
export function previewDeletions(
  rows: BackupRow[],
  input: RemovalInput,
): { count: number; bytes: number } {
  const newestFirst = [...rows].sort((a, b) => b.createdAt - a.createdAt);
  const newest = newestFirst[0]?.name;
  const automatic = newestFirst.filter(
    (row) => row.kind === "auto" && !row.pinned && row.readable,
  );
  const oldestFirst = automatic.filter((row) => row.name !== newest).reverse();
  let held = automatic.length;
  let used = input.used;
  let count = 0;
  let bytes = 0;
  for (const row of oldestFirst) {
    const over =
      held > input.keep ||
      used > input.target ||
      used + input.snapshotBytes > input.limit;
    if (!over) break;
    held -= 1;
    used -= row.bytes;
    count += 1;
    bytes += row.bytes;
  }
  return { count, bytes };
}
