import type { IDockviewPanelProps } from "dockview-react";
import ExpandToSelection from "@/features/navigation/tree/ExpandToSelection";
import TreePanel from "@/features/navigation/tree/TreePanel";
import { FollowingCanvas } from "@/features/workspaces/ui";

export default function LibraryPanel(props: IDockviewPanelProps) {
  return (
    <aside className="h-full overflow-y-auto bg-sidebar p-3 text-sm text-sidebar-foreground">
      <div className="mb-2 flex items-center justify-between gap-2">
        <FollowingCanvas api={props.containerApi} className="min-w-0 flex-1" />
        <ExpandToSelection />
      </div>
      <TreePanel panelId={props.api.id} />
    </aside>
  );
}
