import { useCallback, useEffect, useRef, useState } from "react";
import {
  DockviewReact,
  type DockviewApi,
  type DockviewReadyEvent,
} from "dockview-react";
import "dockview-react/dist/styles/dockview.css";
import "@/features/panels/dock.css";
import { Button } from "@/components/ui/button";
import PanelsMenu from "@/features/panels/PanelsMenu";
import LayoutsMenu from "@/features/panels/LayoutsMenu";
import { layoutState, useLayoutsStore } from "@/features/panels/layouts";
import SearchBar from "@/features/search/SearchBar";
import { setResetHandler } from "@/features/panels/resetLayout";
import { setOpenViewportHandler } from "@/features/panels/openViewport";
import {
  applyCollapse,
  toggleCollapse,
  useCollapseStore,
} from "@/features/panels/collapse";
import {
  COMPONENTS,
  DEFAULT_TAB,
  HeaderActions,
  TAB_COMPONENTS,
} from "@/features/panels/panels";
import {
  DOCK_EDGES,
  PROFLO_THEME,
  loadLayout,
  openCanvas,
  openNewPanel,
  openPanel,
  saveLayout,
} from "@/features/panels/registry";
import ImportDialogs from "@/features/import/ImportDialogs";
import UrlImportDialog from "@/features/import/UrlImportDialog";
import WindowControls from "@/features/window/WindowControls";
import ConfirmDialog from "@/components/ConfirmDialog";
import ImagePicker from "@/features/images/ImagePicker";
import Notices from "@/features/notices/Notices";
import ClipboardShortcuts from "@/features/organize/ClipboardShortcuts";
import DeleteShortcut from "@/features/organize/DeleteShortcut";
import TrashButton from "@/features/organize/TrashButton";
import TrashDialog from "@/features/organize/TrashDialog";
import BatchRenameDialog from "@/features/organize/BatchRenameDialog";
import {
  PlainColorsIndicator,
  SettingsButton,
  SettingsPage,
  SettingsSearch,
  useSettingsPage,
} from "@/features/settings";
import { useChangelogDialog } from "@/features/settings/changelogStore";
import { Search } from "lucide-react";
import { useDashboardStore } from "@/stores/dashboard";
import { useFilterStore } from "@/stores/filter";
import { useSessionStore } from "@/stores/session";
import { useUpdateStore } from "@/stores/updates";
import { EMPTY_PATH, useViewportStore } from "@/stores/viewport";
import { useLibraryStore } from "@/stores/library";
import { useNavigationStore } from "@/stores/navigation";
import Hotkeys from "@/features/tools/Hotkeys";
import Dashboard from "@/features/dashboard/Dashboard";
import FocusButton from "@/features/focus/FocusButton";
import BackupMeter from "@/features/backup/BackupMeter";
import HeaderTitle from "@/features/dashboard/HeaderTitle";
import StatusClock from "./StatusClock";
import WindowSwitcher from "@/features/window/WindowSwitcher";
import { setDockGetter } from "@/features/panels/dockAccess";
import appIcon from "@/assets/icon.png";

const isMac =
  typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);

/** Library on the left, Details on the right, the canvas taking about 80%. */
function buildDefault(dock: DockviewApi) {
  openPanel(dock, "library");
  openPanel(dock, "details");
  requestAnimationFrame(() => {
    const side = Math.max(240, Math.round(dock.width * 0.1));
    for (const id of ["library", "details"]) {
      dock.getPanel(id)?.api.setSize({ width: side });
    }
  });
}

export default function AppShell({ version }: { version: string }) {
  const dockRef = useRef<DockviewApi | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  // The saved layout comes from the database, so the dock mounts once it has arrived
  const savedLayout = useRef<unknown>(null);
  const [layoutReady, setLayoutReady] = useState(false);
  const dashboardOpen = useDashboardStore((state) => state.open);
  const project = useDashboardStore((state) => state.project);
  const updateStatus = useUpdateStore((state) => state.status);
  const searchOpen = useFilterStore((state) => state.open);
  const settingsOpen = useSettingsPage((state) => state.open);
  const libraryReady = useLibraryStore((state) => state.ready);
  const projectPlaced = useLibraryStore((state) =>
    project === null ? false : Boolean(state.library.objects[project]),
  );
  const activePath = useViewportStore(
    (state) => state.paths[state.active] ?? EMPTY_PATH,
  );

  // A project that was deleted closes, and the Dashboard shows
  useEffect(() => {
    if (project !== null && libraryReady && !projectPlaced) {
      useDashboardStore.getState().leave();
    }
  }, [project, libraryReady, projectPlaced]);

  // A project is its own world: the canvas never leaves it
  useEffect(() => {
    if (project === null || dashboardOpen || activePath.length === 0) return;
    if (activePath[0] !== project) {
      useNavigationStore.getState().goToPath([project]);
    }
  }, [project, dashboardOpen, activePath]);

  useEffect(() => {
    void Promise.all([loadLayout(), useCollapseStore.getState().load()]).then(
      ([layout]) => {
        savedLayout.current = layout;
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

  // Blender's Ctrl+Space: fill the window with the dock under the pointer, again to restore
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
  }, []);

  const onReady = useCallback((event: DockviewReadyEvent) => {
    const dock = event.api;
    dockRef.current = dock;
    setDockGetter(() => dockRef.current);

    const saved = savedLayout.current;
    if (saved) {
      try {
        dock.fromJSON(saved as Parameters<DockviewApi["fromJSON"]>[0]);
      } catch {
        // A layout from an older version: start fresh
        dock.clear();
      }
    }
    if (!dock.getPanel("canvas")) {
      openPanel(dock, "canvas");
      if (!saved) buildDefault(dock);
    }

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
        useSessionStore.getState().dropView(panel.id);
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

  function resetLayout() {
    const dock = dockRef.current;
    if (!dock) return;
    const { preferred, apply } = useLayoutsStore.getState();
    if (preferred && apply(preferred, dock)) return;
    dock.clear();
    openPanel(dock, "canvas");
    buildDefault(dock);
  }

  useEffect(() => {
    setResetHandler(resetLayout);
    return () => setResetHandler(null);
  });

  useEffect(() => {
    setOpenViewportHandler((path) => {
      const dock = dockRef.current;
      if (!dock) return;
      const id = openCanvas(dock);
      useViewportStore.getState().openAt(id, path);
      useViewportStore.getState().setActive(id);
    });
    return () => setOpenViewportHandler(null);
  }, []);

  function newCanvas() {
    const dock = dockRef.current;
    if (!dock) return;
    useViewportStore.getState().setActive(openCanvas(dock));
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {/* Application header */}
      <header
        data-tauri-drag-region
        className={`relative flex h-12 shrink-0 items-center border-b bg-background select-none ${
          isMac ? "pr-3 pl-20" : "pl-3"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => {
              useSettingsPage.getState().setOpen(false);
              useDashboardStore.getState().show();
            }}
            title="Dashboard"
            className="logo-button h-9 gap-2 px-2"
          >
            <img
              src={appIcon}
              alt="ProFlo icon"
              draggable={false}
              className="size-5 shrink-0"
            />
            <span className="text-sm font-semibold tracking-tight">ProFlo</span>
          </Button>

          {!settingsOpen && <div className="h-5 w-px bg-border" />}

          {/* Dock palette */}
          {!settingsOpen && (
            <PanelsMenu
              dashboard={dashboardOpen}
              onNewCanvas={newCanvas}
              onNewPanel={(kind) => {
                const dock = dockRef.current;
                if (dock) openNewPanel(dock, kind);
              }}
              onReset={resetLayout}
            />
          )}

          {!dashboardOpen && !settingsOpen && (
            <Button
              type="button"
              variant={searchOpen ? "secondary" : "ghost"}
              size="sm"
              aria-label="Search and filter"
              title="Search and filter"
              aria-pressed={searchOpen}
              onClick={() => useFilterStore.getState().toggle()}
              className="h-8 w-8 px-0"
            >
              <Search className="size-4" />
            </Button>
          )}

          {!dashboardOpen && !settingsOpen && (
            <LayoutsMenu getDock={() => dockRef.current} />
          )}
        </div>

        <div data-tauri-drag-region className="h-full min-w-4 flex-1" />

        <HeaderTitle />

        <div className={`flex items-center gap-0.5 ${isMac ? "" : "pr-2"}`}>
          {settingsOpen && <SettingsSearch />}
          {dashboardOpen && !settingsOpen && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => useChangelogDialog.getState().show()}
            >
              Changelog
            </Button>
          )}
          <FocusButton />
          {!settingsOpen && !dashboardOpen && <BackupMeter />}
          <PlainColorsIndicator />
          {!dashboardOpen && !settingsOpen && <TrashButton />}
          {!settingsOpen && <SettingsButton />}
        </div>

        {!isMac && <WindowControls />}
      </header>

      {/* Search and filter: pushes the dock down while it is open */}
      {!dashboardOpen && !settingsOpen && <SearchBar />}

      {/* Dock */}
      <div className="relative min-h-0 flex-1 bg-[var(--dock-backdrop)]">
        <div
          className={`isolate absolute inset-0 p-1 ${dashboardOpen ? "pointer-events-none invisible" : ""}`}
        >
          {layoutReady && (
            <DockviewReact
              theme={PROFLO_THEME}
              components={COMPONENTS}
              tabComponents={TAB_COMPONENTS}
              defaultTabComponent={DEFAULT_TAB}
              rightHeaderActionsComponent={HeaderActions}
              dndEdges={DOCK_EDGES}
              onReady={onReady}
            />
          )}
        </div>
        {dashboardOpen && <Dashboard />}
        {settingsOpen && <SettingsPage version={version} />}
      </div>

      {/* Status bar */}
      <footer className="flex h-7 shrink-0 items-center justify-between border-t bg-background px-3 text-[11px] text-primary">
        <div className="flex items-center gap-2">
          <span>Version {version || "…"}</span>
          {["available", "backingUp", "downloading", "ready"].includes(
            updateStatus,
          ) && (
            <button
              type="button"
              data-no-hover
              className="bg-cta text-cta-foreground rounded-full px-2 py-0.5 font-medium"
              onClick={() => useUpdateStore.getState().openDialog()}
            >
              {updateStatus === "ready"
                ? "Restart to update"
                : "Update available"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <WindowSwitcher />
          <StatusClock />
        </div>
      </footer>

      <ImportDialogs />
      <UrlImportDialog />
      <ConfirmDialog />
      <ImagePicker />
      <DeleteShortcut />
      <ClipboardShortcuts />
      <Hotkeys />
      <BatchRenameDialog />
      <TrashDialog />
      <Notices />
    </div>
  );
}
