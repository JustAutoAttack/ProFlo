import { create } from "zustand";
import { parseId, type Id } from "@/domain/library/library";
import { loadJson, saveJson } from "@/lib/persisted";
import { scoped } from "@/ipc/windowLabel";
import { useSelectionStore } from "@/stores/canvas/selection";

const PROJECT_KEY = scoped("ui.current-project");

type DashboardStore = {
  /** True while the Home page is showing instead of a project. */
  open: boolean;
  /** The project you are working in, or null when none is open. */
  project: Id | null;
  /** True while the new-project name box is showing. */
  naming: boolean;
  /** Goes up whenever a backup is made, so Home reloads its last-backup time. */
  backupVersion: number;
  /** Remembers the current project from last time. Home still shows first. */
  load: () => Promise<void>;
  /** Shows Home. Does nothing if it is already showing. */
  show: () => void;
  /** Back to the project that is open. Does nothing without one. */
  hide: () => void;
  /** Opens a project: its page, with its own canvas, rooted in it. */
  enter: (project: Id) => void;
  /** Closes the project (for example when it was deleted) and shows Home. */
  leave: () => void;
  beginNewProject: () => void;
  stopNaming: () => void;
  noteBackup: () => void;
};

export const useDashboardStore = create<DashboardStore>()((set, get) => ({
  open: true,
  project: null,
  naming: false,
  backupVersion: 0,
  load: async () => {
    const saved = await loadJson(PROJECT_KEY);
    // A project that no longer exists is cleared by the app shell once the library is loaded
    const project = parseId(saved);
    if (project !== null && get().project === null) {
      set({ project });
    }
  },
  show: () => {
    if (!get().open) set({ open: true });
  },
  hide: () => {
    if (get().project !== null) set({ open: false });
  },
  enter: (project) => {
    useSelectionStore.getState().setSelected([]);
    set({ open: false, project, naming: false });
    saveJson(PROJECT_KEY, project);
  },
  leave: () => {
    set({ open: true, project: null });
    saveJson(PROJECT_KEY, null);
  },
  beginNewProject: () => set({ open: true, naming: true }),
  stopNaming: () => set({ naming: false }),
  noteBackup: () =>
    set((state) => ({ backupVersion: state.backupVersion + 1 })),
}));
