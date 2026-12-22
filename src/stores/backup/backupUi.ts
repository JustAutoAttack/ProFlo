import { create } from "zustand";
import { getBackupStatus, listBackups } from "@/ipc/backup";
import type { BackupRow } from "@/domain/backup/backupRows";
import type { BackupBlocked, BackupStatus } from "@/domain/backup/backupStatus";
import { pushEvent, useFeedStore } from "@/stores/ui/feed";

/** A save that is being written right now. `total` is 0 until images are being copied. */
export type Saving = { done: number; total: number };

type BackupUiStore = {
  /** True while the restore points manager is showing. */
  open: boolean;
  setOpen: (open: boolean) => void;
  /** What the Vault holds against its limits. Null until the first read. */
  status: BackupStatus | null;
  /** The restore points in the Vault, newest first. Null until the first read. */
  rows: BackupRow[] | null;
  /** Set when a save could not fit, until a save succeeds. */
  blocked: BackupBlocked | null;
  /** Set while a restore point is being written. */
  saving: Saving | null;
  /** The path being restored right now, or null. */
  restoring: string | null;
  setRestoring: (path: string | null) => void;
  /** Reads the status again. If two reads overlap, the newest wins. */
  refresh: () => Promise<void>;
  /** Reads the list again. If two reads overlap, the newest wins. */
  loadRows: () => Promise<void>;
  /** A save could not fit: keeps a notice on screen with a way to the manager. */
  block: (blocked: BackupBlocked) => void;
  /** A save succeeded: the full-Vault notice, if any, is resolved. */
  finished: () => void;
  startSaving: () => void;
  saveProgress: (done: number, total: number) => void;
  /** A save ended, one way or the other. */
  endSaving: () => void;
};

let latest = 0;
let latestRows = 0;

export const useBackupUiStore = create<BackupUiStore>()((set, get) => ({
  open: false,
  setOpen: (open) => set({ open }),
  status: null,
  rows: null,
  blocked: null,
  saving: null,
  restoring: null,
  setRestoring: (restoring) => set({ restoring }),
  refresh: async () => {
    const mine = ++latest;
    try {
      const status = await getBackupStatus();
      if (mine === latest) set({ status });
    } catch (error) {
      console.error("Could not read the backup status", error);
    }
  },
  loadRows: async () => {
    const mine = ++latestRows;
    try {
      const rows = await listBackups();
      if (mine === latestRows) set({ rows });
    } catch (error) {
      console.error("Could not list the restore points", error);
      if (mine === latestRows && get().rows === null) set({ rows: [] });
    }
  },
  block: (blocked) => {
    set({ blocked, saving: null });
    pushEvent(blocked.message, "error", "backup", {
      label: "Open restore points",
      run: openBackupManager,
    });
    void get().refresh();
  },
  finished: () => {
    set({ saving: null });
    const { blocked } = get();
    if (!blocked) return;
    set({ blocked: null });
    const feed = useFeedStore.getState();
    for (const event of feed.events) {
      if (event.message === blocked.message) feed.dismiss(event.id);
    }
  },
  startSaving: () => set({ saving: { done: 0, total: 0 } }),
  saveProgress: (done, total) => set({ saving: { done, total } }),
  endSaving: () => set({ saving: null }),
}));

export function openBackupManager() {
  useBackupUiStore.getState().setOpen(true);
}
