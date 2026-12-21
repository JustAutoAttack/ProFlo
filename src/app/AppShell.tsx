import SearchBar from "@/features/organization/search/SearchBar";
import Dashboard from "@/features/first-use/dashboard/Dashboard";
import {
  SettingsPage,
  useSettingsPage,
} from "@/features/personalization/settings";
import { useAppDock } from "@/features/workspaces";
import AppDock from "./workspace/AppDock";
import { useDashboardStore } from "@/stores/dashboard";
import GlobalOverlays from "./GlobalOverlays";
import AppHeader from "./header/AppHeader";
import { useProjectGuard } from "./hooks/useProjectGuard";
import StatusBar from "./status/StatusBar";

export default function AppShell({ version }: { version: string }) {
  const dock = useAppDock();
  useProjectGuard();
  const dashboardOpen = useDashboardStore((state) => state.open);
  const settingsOpen = useSettingsPage((state) => state.open);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader
        getDock={dock.getDock}
        onNewCanvas={dock.newCanvas}
        onNewPanel={dock.newPanel}
        onResetLayout={dock.resetLayout}
      />

      {/* Search and filter: pushes the dock down while it is open */}
      {!dashboardOpen && !settingsOpen && <SearchBar />}

      <div className="relative min-h-0 flex-1 bg-[var(--dock-backdrop)]">
        <AppDock
          layoutReady={dock.layoutReady}
          hidden={dashboardOpen}
          onReady={dock.onReady}
        />
        {dashboardOpen && <Dashboard />}
        {settingsOpen && <SettingsPage version={version} />}
      </div>

      <StatusBar version={version} />
      <GlobalOverlays />
    </div>
  );
}
