import { useEffect, useState } from "react";
import type { DockviewApi } from "dockview-react";
import { useCanvasStore } from "@/stores/canvas/canvas";
import { PANELS } from "./panelDefs";

/** Names the canvas that the Library and Details are following right now. */
export default function FollowingCanvas({
  api,
  className = "mb-2",
}: {
  api: DockviewApi;
  className?: string;
}) {
  const active = useCanvasStore((state) => state.active);
  const [, bump] = useState(0);
  useEffect(() => {
    const panel = api.getPanel(active);
    if (!panel) return;
    const sub = panel.api.onDidTitleChange(() => bump((n) => n + 1));
    return () => sub.dispose();
  }, [api, active]);
  const name = api.getPanel(active)?.api.title ?? "Canvas";
  return (
    <div
      className={`text-muted-foreground flex items-center gap-1.5 text-[11px] ${className}`}
      title="The canvas this panel follows"
    >
      <span className="shrink-0 [&>svg]:size-3">{PANELS.canvas.icon}</span>
      <span className="truncate">{name}</span>
    </div>
  );
}
