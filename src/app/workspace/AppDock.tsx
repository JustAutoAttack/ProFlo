import { DockviewReact, type DockviewReadyEvent } from "dockview-react";
import "dockview-react/dist/styles/dockview.css";
import "./dock.css";
import { DOCK_EDGES, PROFLO_THEME } from "@/modules/workspaces";
import { HeaderActions } from "@/modules/workspaces/ui";
import { COMPONENTS, DEFAULT_TAB, TAB_COMPONENTS } from "./components";
import EmptyDock from "./EmptyDock";

interface AppDockProps {
  layoutReady: boolean;
  /** Hidden while the Dashboard is open; the dock stays mounted so nothing is lost. */
  hidden: boolean;
  onReady: (event: DockviewReadyEvent) => void;
}

export default function AppDock({
  layoutReady,
  hidden,
  onReady,
}: AppDockProps) {
  return (
    <div
      className={`isolate absolute inset-0 p-1 ${hidden ? "pointer-events-none invisible" : ""}`}
    >
      {layoutReady && (
        <DockviewReact
          theme={PROFLO_THEME}
          components={COMPONENTS}
          tabComponents={TAB_COMPONENTS}
          defaultTabComponent={DEFAULT_TAB}
          rightHeaderActionsComponent={HeaderActions}
          dndEdges={DOCK_EDGES}
          watermarkComponent={EmptyDock}
          onReady={onReady}
        />
      )}
    </div>
  );
}
