import { useEffect } from "react";
import type { DockviewApi } from "dockview-react";

/** Blender's Ctrl+Space: fill the window with the dock under the pointer, again to restore. */
export function useDockMaximize(dockRef: {
  readonly current: DockviewApi | null;
}) {
  useEffect(() => {
    let over: EventTarget | null = null;
    function onMove(event: PointerEvent) {
      over = event.target;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.code !== "Space") return;
      const dock = dockRef.current;
      if (!dock) return;
      event.preventDefault();
      const filling = dock.groups.find((g) => g.api.isMaximized());
      if (filling) {
        filling.api.exitMaximized();
        return;
      }
      const group =
        dock.groups.find(
          (g) => over instanceof Node && g.element.contains(over),
        ) ?? dock.activeGroup;
      group?.api.maximize();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dockRef]);
}
