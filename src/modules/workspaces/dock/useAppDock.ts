import { useCallback, useEffect, useRef, useState } from "react";
import type { DockviewApi, DockviewReadyEvent } from "dockview-react";
import { useSessionStore } from "@/stores/canvas/session";
import { useCanvasStore } from "@/stores/canvas/canvas";
import { useSelectionStore } from "@/stores/canvas/selection";
import { layoutState } from "../layouts/layoutState";
import { useLayoutsStore } from "../layouts/layoutsStore";
import { setResetHandler } from "../layouts/resetLayout";
import { loadLayout, saveLayout } from "../panels/layoutPersistence";
import { openCanvas, openNewPanel, openPanel } from "../panels/panelActions";
import { baseId, type PanelId } from "../panels/panelDefs";
import { setOpenViewportHandler } from "../viewports/openViewport";
import { applyCollapse, toggleCollapse } from "./collapse/applyCollapse";
import { useCollapseStore } from "./collapse/collapseStore";
import { setDockGetter } from "./dockAccess";
import {
  connectWindows,
  openTearOff,
  takeTearOff,
  type TearOff,
} from "./crossWindow";
import { buildDefaultLayout, resetToDefaultLayout } from "./defaultLayout";
import { useDockMaximize } from "./useDockMaximize";

export type NewPanelKind = PanelId;

/**
 * Owns the dock: loads the saved layout, wires the dock's events, keeps the layout saved,
 * and exposes the actions the header needs. The dock mounts once `layoutReady` is true.
 */
export function useAppDock() {
  const dockRef = useRef<DockviewApi | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  // The saved layout comes from the database, so the dock mounts once it has arrived
  const savedLayout = useRef<unknown>(null);
  const [layoutReady, setLayoutReady] = useState(false);
  const tornOff = useRef<TearOff | null>(null);
  const disconnect = useRef<(() => void) | null>(null);

  useEffect(() => () => disconnect.current?.(), []);

  useEffect(() => {
    void Promise.all([
      loadLayout(),
      useCollapseStore.getState().load(),
      takeTearOff(),
    ]).then(
      ([layout, , seed]) => {
        savedLayout.current = layout;
        // StrictMode runs this twice, and only the first read finds the seed
        tornOff.current ??= seed;
        setLayoutReady(true);
      },
    );
  }, []);

  useEffect(() => {
    void useSessionStore.getState().load();
    // Reset layout needs the chosen default, even before the Layouts menu is shown
    void useLayoutsStore.getState().load();
  }, []);

  // Write the bookmark and the dock layout right away when the window is hidden or closed
  useEffect(() => {
    function onHide() {
      if (document.visibilityState === "hidden") {
        useSessionStore.getState().flush();
        if (dockRef.current) saveLayout(dockRef.current);
      }
    }
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  // Collapsing or expanding a dock changes the size limits of the docks around it
  useEffect(() => {
    return useCollapseStore.subscribe(() => {
      if (dockRef.current) applyCollapse(dockRef.current);
    });
  }, []);

  useDockMaximize(dockRef);

  const onReady = useCallback((event: DockviewReadyEvent) => {
    const dock = event.api;
    dockRef.current = dock;
    setDockGetter(() => dockRef.current);

    const saved = savedLayout.current;
    let restored = false;
    if (saved) {
      try {
        dock.fromJSON(saved as Parameters<DockviewApi["fromJSON"]>[0]);
        restored = true;
      } catch {
        // A layout from an older version: start fresh
        dock.clear();
      }
    }
    if (!restored) {
      if (tornOff.current) {
        openTearOff(dock, tornOff.current);
      } else {
        openPanel(dock, "canvas");
        buildDefaultLayout(dock);
      }
    }
    disconnect.current?.();
    disconnect.current = connectWindows(dock);

    applyCollapse(dock);
    // Adding a panel to a collapsed dock opens it
    dock.onDidAddPanel((panel) => {
      if (layoutState.switching) return;
      if (panel.group.id in useCollapseStore.getState().collapsed) {
        toggleCollapse(panel.group);
      }
    });
    // Moving docks around changes which split a dock is in, so its limits are planned again
    let planning = 0;
    dock.onDidLayoutChange(() => {
      cancelAnimationFrame(planning);
      planning = requestAnimationFrame(() => applyCollapse(dock));
    });
    // A canvas that is closed forgets its saved view
    dock.onDidRemovePanel((panel) => {
      if (layoutState.switching) return;
      if (panel.id === "canvas" || panel.id.startsWith("canvas-")) {
        useSessionStore.getState().dropViewport(panel.id);
      }
      // With no canvas left, nothing should stay selected out of sight
      if (!dock.panels.some((other) => baseId(other.id) === "canvas")) {
        useSelectionStore.getState().setSelected([]);
      }
    });
    dock.onDidLayoutChange(() => {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        saveLayout(dock);
        useLayoutsStore.getState().refreshDirty(dock);
      }, 300);
    });
  }, []);

  const resetLayout = useCallback(() => {
    const dock = dockRef.current;
    if (dock) resetToDefaultLayout(dock);
  }, []);

  useEffect(() => {
    setResetHandler(resetLayout);
    return () => setResetHandler(null);
  }, [resetLayout]);

  useEffect(() => {
    setOpenViewportHandler((path) => {
      const dock = dockRef.current;
      if (!dock) return;
      const id = openCanvas(dock);
      useCanvasStore.getState().openAt(id, path);
      useCanvasStore.getState().setActive(id);
    });
    return () => setOpenViewportHandler(null);
  }, []);

  const newCanvas = useCallback(() => {
    const dock = dockRef.current;
    if (!dock) return;
    useCanvasStore.getState().setActive(openCanvas(dock));
  }, []);

  const newPanel = useCallback((kind: NewPanelKind) => {
    const dock = dockRef.current;
    if (dock) openNewPanel(dock, kind);
  }, []);

  const getDock = useCallback(() => dockRef.current, []);

  return { layoutReady, onReady, resetLayout, newCanvas, newPanel, getDock };
}
