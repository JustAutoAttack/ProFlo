import { invoke } from ".";

/** What the library takes up on disk, in bytes. */
export type Footprint = {
  /** Size of each image's original file, by asset id. */
  assets: Record<string, number>;
  thumbnails: number;
  database: number;
};

export function libraryFootprint(): Promise<Footprint> {
  return invoke<Footprint>("library_footprint");
}

/** Seconds since the Unix epoch, or null if the library was never backed up. */
export function lastBackupTime(): Promise<number | null> {
  return invoke<number | null>("last_backup_time");
}
