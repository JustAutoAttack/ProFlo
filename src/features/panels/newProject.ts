import { useDashboardStore } from "@/stores/dashboard";
import { useLayoutsStore } from "./layouts";
import { resetDockLayout } from "./resetLayout";

/** Opens a project just made, in the starred layout if there is one. */
export function enterNewProject(id: number) {
  useDashboardStore.getState().enter(id);
  if (useLayoutsStore.getState().preferred) resetDockLayout();
}
