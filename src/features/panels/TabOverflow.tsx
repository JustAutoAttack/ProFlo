import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import type { DockviewGroupPanel } from "dockview-react";

const ITEM =
  "hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs";

/** Appears when tabs do not fit the dock header. Lists the tabs that are cut off so you can switch to one. */
export default function TabOverflow({ group }: { group: DockviewGroupPanel }) {
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  const measure = useCallback(() => {
    const bar = button.current?.closest(".dv-tabs-and-actions-container");
    const list = bar?.querySelector<HTMLElement>(".dv-tabs-container");
    if (!list) return;
    const box = list.getBoundingClientRect();
    const tabs = Array.from(list.querySelectorAll<HTMLElement>(".dv-tab"));
    const ids: string[] = [];
    tabs.forEach((tab, index) => {
      const rect = tab.getBoundingClientRect();
      const panel = group.panels[index];
      if (panel && (rect.right > box.right + 1 || rect.left < box.left - 1)) {
        ids.push(panel.id);
      }
    });
    setHidden((prev) =>
      prev.length === ids.length && prev.every((id, i) => id === ids[i])
        ? prev
        : ids,
    );
  }, [group]);

  useEffect(() => {
    const bar = button.current?.closest(".dv-tabs-and-actions-container");
    const list = bar?.querySelector<HTMLElement>(".dv-tabs-container");
    if (!bar || !list) return;
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    resize.observe(bar);
    const mutate = new MutationObserver(measure);
    mutate.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    list.addEventListener("scroll", measure);
    return () => {
      resize.disconnect();
      mutate.disconnect();
      list.removeEventListener("scroll", measure);
    };
  }, [measure]);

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

  function toggle() {
    if (at) {
      setAt(null);
      return;
    }
    const rect = button.current?.getBoundingClientRect();
    if (rect) setAt({ x: Math.max(8, rect.right - 192), y: rect.bottom + 4 });
  }

  const items = group.panels.filter((panel) => hidden.includes(panel.id));

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={`${hidden.length} more tabs`}
        title={`${hidden.length} more tabs`}
        aria-haspopup="menu"
        aria-expanded={at !== null}
        className={
          hidden.length > 0
            ? "text-muted-foreground hover:bg-accent hover:text-foreground flex h-6 items-center gap-0.5 rounded px-1 text-[10px]"
            : "hidden"
        }
        onClick={toggle}
      >
        <span>{hidden.length}</span>
        <ChevronDown className="size-3.5" />
      </button>
      {at &&
        hidden.length > 0 &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            className="bg-popover text-popover-foreground fixed z-[60] w-48 rounded-md border p-1 shadow-md"
            style={{ left: at.x, top: at.y }}
          >
            {items.map((panel) => (
              <button
                key={panel.id}
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  panel.api.setActive();
                  setAt(null);
                }}
              >
                <span className="min-w-0 flex-1 truncate">
                  {panel.api.title}
                </span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
