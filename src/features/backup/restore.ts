import { formatBytes, plural } from "@/features/dashboard/format";
import {
  inspectBackup,
  pickBackupFile,
  resetAllData,
  type BackupPreview,
} from "@/ipc/backup";
import { useBrushStore } from "@/stores/brush";
import { useClipboardStore } from "@/stores/clipboard";
import { useConfirmStore } from "@/stores/confirm";
import { useDashboardStore } from "@/stores/dashboard";
import { pushEvent } from "@/stores/feed";
import { useLibraryStore } from "@/stores/library";
import { useSelectionStore } from "@/stores/selection";
import { useSettingsStore } from "@/stores/settings";
import { freezeWrites, unfreezeWrites } from "@/stores/persisted";
import { useToolStore } from "@/stores/tool";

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
  const settings = preview.hasSettings
    ? "Your settings come from it too, except the ones that belong to this computer, such as the backup folder. "
    : "";
  return (
    `${made} (${formatBytes(preview.bytes)}). It holds ${holds}. ${settings}` +
    "Your whole library is replaced. A safety copy of the current library is saved first, and undo history is cleared."
  );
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
      title: "Restore from this backup?",
      description: describe(preview),
      confirmLabel: "Restore",
      destructive: true,
      onConfirm: () => {
        void (async () => {
          const restored = await useLibraryStore
            .getState()
            .restoreLibrary(path);
          if (restored) await afterRestore();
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
    title: "Reset all data?",
    description:
      "Deletes every project, space, image and tag, and your settings, then starts ProFlo as if new. A safety copy of the current library is saved first. This cannot be undone.",
    confirmLabel: "Reset all data",
    destructive: true,
    requireText: "RESET",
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
