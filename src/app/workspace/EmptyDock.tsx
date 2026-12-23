import type { IWatermarkPanelProps } from "dockview-react";
import { openPanel } from "@/modules/workspaces/panels/panelActions";
import { PANELS, PANEL_IDS } from "@/modules/workspaces/panels/panelDefs";

/** Shown when every panel is closed: one click opens the first one. */
export default function EmptyDock({ containerApi }: IWatermarkPanelProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4">
      <p className="text-muted-foreground text-sm">Open a panel</p>
      <div className="flex flex-wrap justify-center gap-3">
        {PANEL_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="border-border hover:bg-foreground/10 flex w-28 flex-col items-center gap-2 rounded-lg border p-4 text-xs"
            onClick={() => openPanel(containerApi, id)}
          >
            <span className="text-muted-foreground">{PANELS[id].icon}</span>
            {PANELS[id].title}
          </button>
        ))}
      </div>
    </div>
  );
}
