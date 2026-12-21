import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import type { DockviewApi, DockviewGroupPanel } from "dockview-react";
import { openNewPanel, openPanelIn } from "../panels/panelActions";
import { PANELS, PANEL_IDS, type PanelId } from "../panels/panelDefs";

const ITEM =
  "hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs";

/** A small + on every dock: add a panel to this dock as a tab. */
export default function AddToDock({
  group,
  api,
}: {
  group: DockviewGroupPanel;
  api: DockviewApi;
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!at) return;
    function onPointerDown(event: PointerEvent) {
      const node = event.target as Node;
      if (menu.current?.contains(node) || button.current?.contains(node)) {
        return;
      }
      setAt(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setAt(null);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [at]);

  // Panels that are not already tabs in this dock. The canvas is only added through New canvas.
  const choices = at
    ? PANEL_IDS.filter(
        (id) =>
          !PANELS[id].fixed && !group.panels.some((panel) => panel.id === id),
      )
    : [];

  function toggle() {
    if (at) {
      setAt(null);
      return;
    }
    const rect = button.current?.getBoundingClientRect();
    if (rect) setAt({ x: Math.max(8, rect.right - 192), y: rect.bottom + 4 });
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Add a panel to this dock"
        title="Add a panel to this dock"
        aria-haspopup="menu"
        aria-expanded={at !== null}
        className="text-muted-foreground hover:bg-accent hover:text-foreground flex size-6 items-center justify-center rounded"
        onClick={toggle}
      >
        <Plus className="size-3.5" />
      </button>
      {at &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            className="bg-popover text-popover-foreground fixed z-[60] w-48 rounded-md border p-1 shadow-md"
            style={{ left: at.x, top: at.y }}
          >
            {choices.map((id) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  openPanelIn(api, id as PanelId, group);
                  setAt(null);
                }}
              >
                <span className="text-muted-foreground">{PANELS[id].icon}</span>
                <span className="flex-1">{PANELS[id].title}</span>
              </button>
            ))}
            {choices.length > 0 && <div className="bg-border my-1 h-px" />}
            {(["canvas", "library", "details"] as PanelId[]).map((kind) => (
              <button
                key={kind}
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  openNewPanel(api, kind, group);
                  setAt(null);
                }}
              >
                <span className="text-muted-foreground">
                  {PANELS[kind].icon}
                </span>
                <span className="flex-1">{PANELS[kind].title}</span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
