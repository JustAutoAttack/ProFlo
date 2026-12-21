import { useEffect, useState } from "react";
import type { DockviewPanelApi } from "dockview-react";
import { useCollapseStore } from "./collapseStore";

/** True while the group a panel sits in is collapsed (the panel follows it when moved). */
export function useGroupCollapsed(api: DockviewPanelApi): boolean {
  const [groupId, setGroupId] = useState(() => api.group.id);
  useEffect(() => {
    const sub = api.onDidGroupChange(() => setGroupId(api.group.id));
    return () => sub.dispose();
  }, [api]);
  return useCollapseStore((state) => groupId in state.collapsed);
}
