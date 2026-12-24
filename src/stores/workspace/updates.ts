import { create } from "zustand";
import { backupNow } from "@/ipc/backup";
import {
  checkForUpdate,
  prepareUpdateRestart,
  restartApp,
  type Update,
} from "@/ipc/updates";
import { pushEvent } from "@/stores/ui/feed";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "upToDate"
  | "available"
  | "backingUp"
  | "downloading"
  | "ready"
  | "error";

type UpdateStore = {
  status: UpdateStatus;
  version: string | null;
  notes: string | null;
  downloaded: number;
  total: number | null;
  error: string | null;
  /** When the last successful check finished (ms since the epoch). Null until one has this session. */
  lastChecked: number | null;
  /** True while the update dialog is showing. */
  dialog: boolean;
  /** Looks for a newer version. A manual check opens the dialog, an automatic one only says so. */
  check: (manual: boolean) => Promise<void>;
  /** Saves a backup, then downloads. Only called after the person agrees. */
  download: () => Promise<void>;
  /** Installs and restarts. Only called when the person asks. */
  restart: () => Promise<void>;
  /** Records a scheduled check that found nothing newer. */
  noteChecked: () => void;
  openDialog: () => void;
  closeDialog: () => void;
};

/** The update found by the last check. It is not state, because it is not plain data. */
let pending: Update | null = null;

export const useUpdateStore = create<UpdateStore>()((set, get) => ({
  status: "idle",
  version: null,
  notes: null,
  downloaded: 0,
  total: null,
  error: null,
  lastChecked: null,
  dialog: false,
  check: async (manual) => {
    const { status } = get();
    const working =
      status === "checking" ||
      status === "backingUp" ||
      status === "downloading";
    const found = status === "ready" || (status === "available" && pending);
    if (working || found) {
      if (manual) set({ dialog: true });
      return;
    }
    set({ status: "checking", error: null, dialog: manual || get().dialog });
    try {
      const update = await checkForUpdate();
      set({ lastChecked: Date.now() });
      if (!update) {
        pending = null;
        set({ status: "upToDate", version: null, notes: null });
        return;
      }
      pending = update;
      set({
        status: "available",
        version: update.version,
        notes: update.body ?? null,
        downloaded: 0,
        total: null,
      });
      if (!manual) {
        pushEvent(
          `ProFlo ${update.version} is available. Select Update available in the status bar.`,
        );
      }
    } catch (error) {
      pending = null;
      if (manual) {
        set({ status: "error", error: String(error) });
      } else {
        // An automatic check that fails (offline, for example) stays quiet
        console.warn("Update check failed", error);
        set({ status: "idle" });
      }
    }
  },
  download: async () => {
    const update = pending;
    if (!update || get().status !== "available") return;
    set({ status: "backingUp", error: null });
    try {
      await backupNow("preUpdate");
    } catch (error) {
      set({
        status: "error",
        error: `Could not make an auto-save first, so the update was not downloaded: ${String(error)}`,
      });
      return;
    }
    set({ status: "downloading", downloaded: 0, total: null });
    try {
      await update.download((event) => {
        if (event.event === "Started") {
          set({ total: event.data.contentLength ?? null, downloaded: 0 });
        } else if (event.event === "Progress") {
          set((state) => ({
            downloaded: state.downloaded + event.data.chunkLength,
          }));
        }
      });
      set({ status: "ready" });
    } catch (error) {
      set({ status: "error", error: String(error) });
    }
  },
  restart: async () => {
    const update = pending;
    if (!update || get().status !== "ready") return;
    try {
      await prepareUpdateRestart();
      await update.install();
      await restartApp();
    } catch (error) {
      set({ status: "error", error: String(error) });
    }
  },
  noteChecked: () => set({ lastChecked: Date.now() }),
  openDialog: () => set({ dialog: true }),
  closeDialog: () => set({ dialog: false }),
}));
