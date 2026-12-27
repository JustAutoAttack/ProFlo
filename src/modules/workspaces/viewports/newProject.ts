import type { Id } from "@/domain/library/library";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLayoutsStore } from "../layouts/layoutsStore";
import { resetDockLayout } from "../layouts/resetLayout";

/** Opens a project just made, in the starred layout if there is one. */
export function enterNewProject(id: Id) {
  useDashboardStore.getState().enter(id);
  if (useLayoutsStore.getState().preferred) resetDockLayout();
}
