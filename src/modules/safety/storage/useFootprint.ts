import { useEffect, useState } from "react";
import { libraryFootprint, type Footprint } from "@/ipc/dashboard";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";

/**
 * What the library takes up on disk. Read again when the library changes or a restore point is
 * made. With `enabled` false nothing is read, so a closed dialog costs nothing.
 */
export function useFootprint(enabled = true): Footprint | null {
  const library = useLibraryStore((state) => state.library);
  const backupVersion = useDashboardStore((state) => state.backupVersion);
  const [footprint, setFootprint] = useState<Footprint | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    libraryFootprint()
      .then((value) => {
        if (live) setFootprint(value);
      })
      .catch(() => {
        // Keep what was shown
      });
    return () => {
      live = false;
    };
  }, [enabled, library, backupVersion]);

  return footprint;
}
