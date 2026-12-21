import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import type { IDockviewHeaderActionsProps } from "dockview-react";
import { toggleCollapse } from "../dock/collapse/applyCollapse";
import { useCollapseStore } from "../dock/collapse/collapseStore";
import AddToDock from "../dock/AddToDock";
import TabOverflow from "../dock/TabOverflow";
import { PANELS, baseId } from "./panelDefs";

const BUTTON =
  "text-muted-foreground hover:bg-accent hover:text-foreground flex size-6 items-center justify-center rounded";

/** Buttons at the right end of a group's tab bar, depending on the active panel. */
export default function HeaderActions(props: IDockviewHeaderActionsProps) {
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
          className={BUTTON}
          aria-label="Collapse dock"
          title="Collapse dock"
          onClick={() => toggleCollapse(group)}
        >
          <Minus className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        className={BUTTON}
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
          className={BUTTON}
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
