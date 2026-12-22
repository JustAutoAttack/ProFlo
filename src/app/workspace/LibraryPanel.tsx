import type { IDockviewPanelProps } from "dockview-react";
import ExpandToSelection from "@/modules/navigation/tree/ExpandToSelection";
import TreePanel from "@/modules/navigation/tree/TreePanel";
import { FollowingCanvas } from "@/modules/workspaces/ui";
import { useCanvasStore } from "@/stores/canvas/canvas";

export default function LibraryPanel(props: IDockviewPanelProps) {
  const hasCanvas = useCanvasStore((state) => state.ids.length > 0);
  return (
    <aside className="h-full overflow-y-auto bg-sidebar p-3 text-sm text-sidebar-foreground">
      <div className="mb-2 flex items-center justify-between gap-2">
        {hasCanvas ? (
          <FollowingCanvas
            api={props.containerApi}
            className="min-w-0 flex-1"
          />
        ) : (
          <span className="flex-1" />
        )}
        <ExpandToSelection />
      </div>
      <TreePanel panelId={props.api.id} />
    </aside>
  );
}
