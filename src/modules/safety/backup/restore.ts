import { formatBytes, plural } from "@/lib/format";
import {
  inspectBackup,
  pickBackupFile,
  resetAllData,
  type BackupPreview,
} from "@/ipc/backup";
import { useBackupUiStore } from "@/stores/backup/backupUi";
import { useBrushStore } from "@/stores/canvas/brush";
import { useClipboardStore } from "@/stores/canvas/clipboard";
import { useConfirmStore } from "@/stores/ui/confirm";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { pushEvent } from "@/stores/ui/feed";
import { useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useSettingsStore } from "@/stores/settings/settings";
import { freezeWrites, unfreezeWrites } from "@/lib/persisted";
import { useToolStore } from "@/stores/canvas/tool";

function describe(preview: BackupPreview): string {
  const made =
    preview.createdAt > 0
      ? `Made ${new Date(preview.createdAt * 1000).toLocaleString()} by ProFlo ${preview.appVersion}`
      : `Made by ProFlo ${preview.appVersion}`;
  const holds = [
    plural(preview.projects, "project"),
    plural(preview.items, "item"),
    plural(preview.images, "image"),
  ].join(", ");
  const settings = preview.hasSettings ? " Settings included." : "";
  return `${made} (${formatBytes(preview.bytes)}). ${holds}.${settings} Replaces your whole library. An auto-save is made first.`;
}

/** Navigation, selection and the clipboard may point at things that no longer exist. */
async function afterRestore() {
  useDashboardStore.getState().leave();
  useSelectionStore.getState().setSelected([]);
  useClipboardStore.getState().clear();
  useDashboardStore.getState().noteBackup();
  await useSettingsStore.getState().reload();
  void useBrushStore.getState().load();
  void useToolStore.getState().load();
}

/**
 * Starts a restore: picks a file (unless one is given), checks it, and shows what it holds.
 * Nothing changes until the person confirms. A file that cannot be used says why.
 */
export async function askRestore(known?: string): Promise<void> {
  try {
    const path = known ?? (await pickBackupFile());
    if (!path) return;
    const preview = await inspectBackup(path);
    useConfirmStore.getState().ask({
      title: "Restore your library?",
      description: describe(preview),
      confirmLabel: "Restore",
      destructive: true,
      onConfirm: () => {
        void (async () => {
          const ui = useBackupUiStore.getState();
          ui.setRestoring(path);
          try {
            const restored = await useLibraryStore
              .getState()
              .restoreLibrary(path);
            if (restored) await afterRestore();
          } finally {
            ui.setRestoring(null);
          }
        })();
      },
    });
  } catch (error) {
    pushEvent(String(error), "error");
  }
}

/** Asks twice over, then erases everything. A safety copy is saved first; not undoable. */
export function askReset(): void {
  useConfirmStore.getState().ask({
    title: "Delete all data?",
    description:
      "Deletes all projects, items, tags, content and preferences, then starts ProFlo as new. Auto-saves are kept, and one is made first.",
    confirmLabel: "Delete all data",
    destructive: true,
    requireText: "DELETE",
    onConfirm: () => {
      void (async () => {
        // Nothing may be written back while the data is being erased, or after it
        freezeWrites();
        try {
          await resetAllData();
          window.location.reload();
        } catch (error) {
          unfreezeWrites();
          pushEvent(String(error), "error");
        }
      })();
    },
  });
}

const AFTER_RELOAD = "proflo.afterReload";

/** A toast for after the window reloads, which would otherwise discard it. */
export function noteAfterReload(message: string): void {
  try {
    sessionStorage.setItem(AFTER_RELOAD, message);
  } catch {
    // Storage is unavailable
  }
}

/** Shows the toast left by `noteAfterReload`, once. */
export function showAfterReload(): void {
  try {
    const message = sessionStorage.getItem(AFTER_RELOAD);
    if (!message) return;
    sessionStorage.removeItem(AFTER_RELOAD);
    pushEvent(message);
  } catch {
    // Storage is unavailable
  }
}
