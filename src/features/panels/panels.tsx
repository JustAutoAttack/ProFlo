import type {
  DockviewApi,
  IDockviewHeaderActionsProps,
  IDockviewPanelHeaderProps,
  IDockviewPanelProps,
} from "dockview-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import Canvas from "@/canvas/renderer/Canvas";
import DetailsPanel from "@/features/details/DetailsPanel";
import Breadcrumbs from "@/features/navigation/Breadcrumbs";
import ExpandToSelection from "@/features/tree/ExpandToSelection";
import TreePanel from "@/features/tree/TreePanel";
import Toolbar from "@/features/tools/Toolbar";
import { useViewportStore } from "@/stores/viewport";
import AddToDock from "./AddToDock";
import TabOverflow from "./TabOverflow";
import {
  toggleCollapse,
  useCollapseStore,
  useGroupCollapsed,
} from "./collapse";
import { PANELS, baseId } from "./registry";

function CanvasPanel(props: IDockviewPanelProps) {
  const viewportId = props.api.id;
  const hidden = useGroupCollapsed(props.api);
  return (
    <main
      className={`relative h-full overflow-hidden rounded-b-[9px] ${hidden ? "invisible" : ""}`}
      aria-label="Workspace canvas"
      onPointerDownCapture={() =>
        useViewportStore.getState().setActive(viewportId)
      }
      // Only a click makes a canvas the active one. Hovering over it changes nothing, so the
      // Library and Details keep following the canvas you last worked in.
    >
      <Canvas viewportId={viewportId} />
      <div className="absolute top-3 left-3 z-10 max-w-[calc(100%-1.5rem)]">
        <Breadcrumbs viewportId={viewportId} />
      </div>
      <Toolbar viewportId={viewportId} />
    </main>
  );
}

/** Names the canvas that the Library and Details are following right now. */
function FollowingCanvas({
  api,
  className = "mb-2",
}: {
  api: DockviewApi;
  className?: string;
}) {
  const active = useViewportStore((state) => state.active);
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

function LibraryPanel(props: IDockviewPanelProps) {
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

function InspectorPanelWrapper(props: IDockviewPanelProps) {
  return (
    <aside className="h-full overflow-y-auto bg-sidebar p-3 text-sm text-sidebar-foreground">
      <FollowingCanvas api={props.containerApi} />
      <DetailsPanel />
    </aside>
  );
}

/** The slim header of a dock: icon and title, no close button. It is also the grab handle. */
function PanelTab(props: IDockviewPanelHeaderProps) {
  const def = PANELS[baseId(props.api.id)];
  const [renaming, setRenaming] = useState(false);
  // Only the first canvas is permanent: more can be opened and closed
  const closable = !(def?.fixed && props.api.id === baseId(props.api.id));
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

/** Buttons at the right end of a group's tab bar, depending on the active panel. */
export function HeaderActions(props: IDockviewHeaderActionsProps) {
  const { group, containerApi } = props;
  const root = useRef<HTMLDivElement | null>(null);
  const [card, setCard] = useState<Element | null>(null);
  const attach = useCallback((node: HTMLDivElement | null) => {
    root.current = node;
    setCard(node?.closest(".dv-groupview") ?? null);
  }, []);
  const isCollapsed = useCollapseStore((state) => group.id in state.collapsed);
  const cover = group.activePanel ?? group.panels[0];
  const coverIcon = cover ? PANELS[baseId(cover.id)]?.icon : null;
  const subscribe = useCallback(
    (notify: () => void) => {
      const sub = containerApi.onDidMaximizedGroupChange(notify);
      return () => sub.dispose();
    },
    [containerApi],
  );
  const maximized = useSyncExternalStore(subscribe, () =>
    group.api.isMaximized(),
  );

  // Marks the dock card while it fills the window, so the style can show it is temporary
  useEffect(() => {
    const card = root.current?.closest(".dv-groupview");
    card?.toggleAttribute("data-maximized", maximized);
    return () => card?.removeAttribute("data-maximized");
  }, [maximized]);

  // The canvas can never be closed, so close-all only touches the rest
  const closable = group.panels.filter(
    (panel) =>
      !(PANELS[baseId(panel.id)]?.fixed && panel.id === baseId(panel.id)),
  );
  const button =
    "text-muted-foreground hover:bg-accent hover:text-foreground flex size-6 items-center justify-center rounded";

  return (
    <div ref={attach} className="flex h-full items-center gap-0.5 pr-1">
      {card &&
        isCollapsed &&
        createPortal(
          <button
            type="button"
            className="dock-collapsed-cover"
            aria-label="Expand dock"
            title="Expand dock"
            onClick={() => toggleCollapse(group)}
          >
            {coverIcon}
          </button>,
          card,
        )}
      <TabOverflow group={group} />
      <AddToDock group={group} api={containerApi} />
      {!maximized && (
        <button
          type="button"
          className={button}
          aria-label="Collapse dock"
          title="Collapse dock"
          onClick={() => toggleCollapse(group)}
        >
          <Minus className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        className={button}
        aria-label={maximized ? "Restore dock size" : "Fill the window"}
        title={maximized ? "Restore dock size" : "Fill the window"}
        onClick={() =>
          maximized ? group.api.exitMaximized() : group.api.maximize()
        }
      >
        {maximized ? (
          <Minimize2 className="size-3.5" />
        ) : (
          <Maximize2 className="size-3.5" />
        )}
      </button>
      {closable.length > 0 && (
        <button
          type="button"
          className={button}
          aria-label="Close all in this dock"
          title="Close all in this dock"
          onClick={() => [...closable].forEach((panel) => panel.api.close())}
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export const COMPONENTS = {
  canvas: CanvasPanel,
  library: LibraryPanel,
  details: InspectorPanelWrapper,
};

export const TAB_COMPONENTS = { fixed: PanelTab, panel: PanelTab };
export const DEFAULT_TAB = PanelTab;
