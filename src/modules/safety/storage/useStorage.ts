import { useEffect, useMemo } from "react";
import type { Footprint } from "@/ipc/dashboard";
import type { BackupStatus } from "@/domain/backup/backupStatus";
import {
  contentStats,
  storageBreakdown,
  type StorageBreakdown,
  type StorageBytes,
} from "@/modules/safety/storage/storage";
import { useBackupUiStore } from "@/stores/backup/backupUi";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";
import { trashStats, type TrashStats } from "./trash";

const NO_TRASH: TrashStats = { items: 0, bytes: 0 };

export type StorageView = {
  status: BackupStatus | null;
  /** Both the disk numbers and the auto-save numbers have arrived. */
  loaded: boolean;
  bytes: StorageBytes;
  breakdown: StorageBreakdown;
  /** How many imported files ProFlo keeps. */
  files: number;
  trash: TrashStats;
};

/**
 * Every number for Home and the storage manager, in one place. Content is the imported files
 * outside the Trash; the Trash is its own kind. With `enabled` false nothing is read.
 */
export function useStorage(
  footprint: Footprint | null,
  enabled = true,
): StorageView {
  const status = useBackupUiStore((state) => state.status);
  const backupVersion = useDashboardStore((state) => state.backupVersion);
  const library = useLibraryStore((state) => state.library);

  useEffect(() => {
    if (!enabled) return;
    void useBackupUiStore.getState().refresh();
  }, [enabled, backupVersion]);

  const trash = useMemo(
    () => (footprint ? trashStats(library, footprint.assets) : NO_TRASH),
    [library, footprint],
  );
  const content = footprint
    ? contentStats(footprint.assets)
    : { files: 0, bytes: 0 };
  const bytes: StorageBytes = {
    content: Math.max(0, content.bytes - trash.bytes),
    previews: footprint?.thumbnails ?? 0,
    autosaves: (status?.used ?? 0) + (status?.poolBytes ?? 0),
    database: footprint?.database ?? 0,
    trash: trash.bytes,
  };
  return {
    status,
    loaded: footprint !== null && status !== null,
    bytes,
    breakdown: storageBreakdown(bytes),
    files: content.files,
    trash,
  };
}
