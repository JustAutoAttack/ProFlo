import { useEffect } from "react";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { EMPTY_PATH, useCanvasStore } from "@/stores/canvas/canvas";

/** Keeps the open project valid: a deleted project closes, and the canvas never leaves it. */
export function useProjectGuard() {
  const dashboardOpen = useDashboardStore((state) => state.open);
  const project = useDashboardStore((state) => state.project);
  const libraryReady = useLibraryStore((state) => state.ready);
  const projectPlaced = useLibraryStore((state) =>
    project === null ? false : Boolean(state.library.objects[project]),
  );
  const activePath = useCanvasStore(
    (state) => state.paths[state.active] ?? EMPTY_PATH,
  );

  // A project that was deleted closes, and the Dashboard shows
  useEffect(() => {
    if (project !== null && libraryReady && !projectPlaced) {
      useDashboardStore.getState().leave();
    }
  }, [project, libraryReady, projectPlaced]);

  // A project is its own world: the canvas never leaves it
  useEffect(() => {
    if (project === null || dashboardOpen || activePath.length === 0) return;
    if (activePath[0] !== project) {
      useNavigationStore.getState().goToPath([project]);
    }
  }, [project, dashboardOpen, activePath]);
}
