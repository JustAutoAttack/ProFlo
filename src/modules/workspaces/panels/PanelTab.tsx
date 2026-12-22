import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { IDockviewPanelHeaderProps } from "dockview-react";
import { PANELS, baseId } from "./panelDefs";

/** The slim header of a dock: icon and title, no close button. It is also the grab handle. */
export default function PanelTab(props: IDockviewPanelHeaderProps) {
  const def = PANELS[baseId(props.api.id)];
  const [renaming, setRenaming] = useState(false);
  // Any canvas can be closed, as long as another one stays open
  const { containerApi } = props;
  const countCanvases = () =>
    containerApi.panels.filter((panel) => baseId(panel.id) === "canvas").length;
  const [canvases, setCanvases] = useState(countCanvases);
  useEffect(() => {
    const update = () => setCanvases(countCanvases());
    const added = containerApi.onDidAddPanel(update);
    const removed = containerApi.onDidRemovePanel(update);
    update();
    return () => {
      added.dispose();
      removed.dispose();
    };
  }, [containerApi]);
  const closable = !def?.fixed || canvases > 1;
  return (
    <div className="flex h-full min-w-0 cursor-grab items-center gap-1.5 px-3 text-xs select-none active:cursor-grabbing">
      {def && (
        <span className="text-muted-foreground shrink-0">{def.icon}</span>
      )}
      {renaming ? (
        <input
          autoFocus
          defaultValue={props.api.title}
          aria-label="Panel name"
          className="bg-background min-w-0 flex-1 rounded px-1 outline-none ring-1 ring-ring"
          onFocus={(event) => event.target.select()}
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onBlur={(event) => {
            const title = event.target.value.trim();
            if (title) props.api.setTitle(title);
            setRenaming(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            else if (event.key === "Escape") setRenaming(false);
          }}
        />
      ) : (
        <span
          className="min-w-0 flex-1 truncate"
          title="Double-click to rename"
          onDoubleClick={() => setRenaming(true)}
        >
          {props.api.title}
        </span>
      )}
      {def && closable && (
        <button
          type="button"
          aria-label={`Close ${props.api.title}`}
          title={`Close ${props.api.title}`}
          className="text-muted-foreground hover:bg-foreground/15 hover:text-foreground flex size-4 shrink-0 items-center justify-center rounded-full"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            props.api.close();
          }}
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  );
}
