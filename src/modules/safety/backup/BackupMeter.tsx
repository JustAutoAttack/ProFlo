import { useEffect } from "react";
import { HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openBackupManager, useBackupUiStore } from "@/stores/backup/backupUi";
import { useDashboardStore } from "@/stores/workspace/dashboard";

/** Opens the storage manager. Red when the backup folder is gone; pulses while saving. */
export default function BackupMeter() {
  const status = useBackupUiStore((state) => state.status);
  const saving = useBackupUiStore((state) => state.saving);
  const backupVersion = useDashboardStore((state) => state.backupVersion);

  useEffect(() => {
    void useBackupUiStore.getState().refresh();
  }, [backupVersion]);

  const problem = status !== null && !status.available;
  const tone = problem
    ? "text-destructive"
    : saving
      ? "text-cta animate-pulse"
      : "text-muted-foreground";

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label="Storage"
      title="Storage"
      onClick={openBackupManager}
      className="h-7 px-2"
    >
      <HardDrive className={`size-3.5 ${tone}`} />
    </Button>
  );
}
