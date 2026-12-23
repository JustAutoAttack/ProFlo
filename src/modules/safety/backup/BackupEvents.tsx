import { useEffect } from "react";
import {
  takePendingOpen,
  onBackupError,
  onBackupDone,
  onBackupBlocked,
  onBackupFileOpened,
  onBackupProgress,
  onBackupStarted,
} from "@/ipc/backup";
import { useBackupUiStore } from "@/stores/backup/backupUi";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { pushEvent } from "@/stores/ui/feed";
import {
  askImportProject,
  isProjectFile,
} from "@/modules/safety/project-files/projectFiles";
import { askRestore, showAfterReload } from "./restore";

/**
 * Listens for backup notifications and files opened by the system.
 * Renders nothing.
 */
export default function BackupEvents() {
  useEffect(() => {
    let mounted = true;
    let current = "";

    function openOffered() {
      void takePendingOpen()
        .then((path) => {
          if (!mounted || !path) return;
          void (isProjectFile(path)
            ? askImportProject(path)
            : askRestore(path));
        })
        .catch(console.error);
    }

    const subscriptions = [
      onBackupError((message) => {
        const ui = useBackupUiStore.getState();
        ui.endSaving();
        // A full Vault is already on screen, with its own action
        if (!ui.blocked || !message.includes(ui.blocked.message)) {
          pushEvent(message, "error");
        }
        void ui.refresh();
      }),
      onBackupDone(() => {
        useDashboardStore.getState().noteBackup();
        useBackupUiStore.getState().finished();
        if (current === "auto") pushEvent("Auto-saved");
        current = "";
      }),
      onBackupStarted((kind) => {
        current = kind;
        useBackupUiStore.getState().startSaving();
      }),
      onBackupProgress((done, total) =>
        useBackupUiStore.getState().saveProgress(done, total),
      ),
      onBackupBlocked((blocked) => useBackupUiStore.getState().block(blocked)),
      onBackupFileOpened(openOffered),
    ];

    openOffered();
    showAfterReload();

    return () => {
      mounted = false;

      for (const subscription of subscriptions) {
        void subscription.then((unlisten) => unlisten());
      }
    };
  }, []);

  return null;
}
