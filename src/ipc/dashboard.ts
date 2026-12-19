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

/** Deletes every generated preview. Returns the bytes freed. They are rebuilt when needed. */
export function clearPreviews(): Promise<number> {
  return invoke<number>("clear_previews");
}

/** Deletes imported files that no project and nothing in the Trash uses. */
export function clearUnusedContent(): Promise<void> {
  return invoke<void>("clear_unused_content");
}

/**
 * Deletes every imported file and every image that uses one, after saving a safety copy.
 * The window should reload afterwards.
 */
export function deleteAllContent(): Promise<unknown> {
  return invoke<unknown>("delete_all_content");
}

/** Imported files that no object, cover or thumbnail uses, and nothing in the Trash uses. */
export type UnusedContent = { files: number; bytes: number };

export function unusedContent(): Promise<UnusedContent> {
  return invoke<UnusedContent>("unused_content");
}

/** Seconds since the Unix epoch, or null if the library was never backed up. */
export function lastBackupTime(): Promise<number | null> {
  return invoke<number | null>("last_backup_time");
}
