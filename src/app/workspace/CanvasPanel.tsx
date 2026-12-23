import type { IDockviewPanelProps } from "dockview-react";
import Canvas from "@/engine/canvas/Canvas";
import type { ViewportSlots } from "@/engine/viewport/slots";
import { ViewportContextMenu } from "@/modules/canvas/context-menu/ViewportContextMenu";
import Breadcrumbs from "@/modules/navigation/breadcrumbs/Breadcrumbs";
import RadialMenu from "@/modules/personalization/quick-actions/RadialMenu";
import Toolbar from "@/modules/canvas/toolbar/Toolbar";
import { useGroupCollapsed } from "@/modules/workspaces";
import { useCanvasStore } from "@/stores/canvas/canvas";

// Module-level, so the slot components keep one identity and never remount between renders.
const SLOTS: ViewportSlots = { ContextMenu: ViewportContextMenu };

export default function CanvasPanel(props: IDockviewPanelProps) {
  const canvasId = props.api.id;
  const hidden = useGroupCollapsed(props.api);
  return (
    <main
      className={`relative h-full overflow-hidden rounded-b-[9px] ${hidden ? "invisible" : ""}`}
      aria-label="Workspace canvas"
      onPointerDownCapture={() => useCanvasStore.getState().setActive(canvasId)}
      // Only a click makes a canvas the active one. Hovering over it changes nothing, so the
      // Library and Details keep following the canvas you last worked in.
    >
      <Canvas canvasId={canvasId} slots={SLOTS} />
      <RadialMenu canvasId={canvasId} />
      <div className="absolute top-3 left-3 z-10 max-w-[calc(100%-1.5rem)]">
        <Breadcrumbs canvasId={canvasId} />
      </div>
      <Toolbar canvasId={canvasId} />
    </main>
  );
}
