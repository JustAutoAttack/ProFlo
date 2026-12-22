import { useEffect, useState } from "react";
import { unusedContent, type UnusedContent } from "@/ipc/dashboard";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";

/** Imported files nothing uses. With `enabled` false nothing is read. */
export function useUnused(enabled = true): UnusedContent | null {
  const library = useLibraryStore((state) => state.library);
  const backupVersion = useDashboardStore((state) => state.backupVersion);
  const [value, setValue] = useState<UnusedContent | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    unusedContent()
      .then((next) => {
        if (live) setValue(next);
      })
      .catch(() => {
        // Keep what was shown
      });
    return () => {
      live = false;
    };
  }, [enabled, library, backupVersion]);

  return value;
}
