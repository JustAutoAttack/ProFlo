import { useEffect } from "react";
import {
  takePendingOpen,
  onBackupError,
  onBackupDone,
  onBackupFileOpened,
} from "@/ipc/backup";
import { useDashboardStore } from "@/stores/dashboard";
import { pushEvent } from "@/stores/feed";
import {
  askImportProject,
  isProjectFile,
} from "@/features/projects/projectFiles";
import { askRestore } from "./restore";

/**
 * Listens for backup notifications and files opened by the system.
 * Renders nothing.
 */
export default function BackupEvents() {
  useEffect(() => {
    let mounted = true;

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
      onBackupError((message) => pushEvent(message, "error")),
      onBackupDone(() => useDashboardStore.getState().noteBackup()),
      onBackupFileOpened(openOffered),
    ];

    openOffered();

    return () => {
      mounted = false;

      for (const subscription of subscriptions) {
        void subscription.then((unlisten) => unlisten());
      }
    };
  }, []);

  return null;
}
