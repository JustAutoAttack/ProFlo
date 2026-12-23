import type { DockviewApi } from "dockview-react";
import { Search } from "lucide-react";
import appIcon from "@/assets/icon.png";
import { Button } from "@/components/ui/button";
import BackupMeter from "@/modules/safety/backup/BackupMeter";
import HeaderTitle from "@/app/header/HeaderTitle";
import FocusButton from "@/modules/workspaces/focus/FocusButton";
import TrashButton from "@/modules/safety/trash/TrashButton";
import {
  PlainColorsIndicator,
  SettingsButton,
  SettingsSearch,
  useSettingsPage,
} from "@/modules/personalization/settings";
import { useChangelogDialog } from "@/modules/personalization/changelog/changelogStore";
import WindowControls from "@/modules/app-behavior/window/WindowControls";
import type { NewPanelKind } from "@/modules/workspaces";
import { LayoutsMenu, PanelsMenu } from "@/modules/workspaces/ui";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useFilterStore } from "@/stores/library/filter";
import { isMac } from "../platform";

interface AppHeaderProps {
  getDock: () => DockviewApi | null;
  onNewCanvas: () => void;
  onNewPanel: (kind: NewPanelKind) => void;
  onResetLayout: () => void;
}

/** The application header: logo, dock palette, search, layouts, and window actions. */
export default function AppHeader({
  getDock,
  onNewCanvas,
  onNewPanel,
  onResetLayout,
}: AppHeaderProps) {
  const dashboardOpen = useDashboardStore((state) => state.open);
  const settingsOpen = useSettingsPage((state) => state.open);
  const searchOpen = useFilterStore((state) => state.open);
  const showDockTools = !dashboardOpen && !settingsOpen;

  return (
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

        {!settingsOpen && (
          <PanelsMenu
            dashboard={dashboardOpen}
            onNewCanvas={onNewCanvas}
            onNewPanel={onNewPanel}
            onReset={onResetLayout}
          />
        )}

        {showDockTools && (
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

        {showDockTools && <LayoutsMenu getDock={getDock} />}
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
        {showDockTools && <BackupMeter />}
        <PlainColorsIndicator />
        {showDockTools && <TrashButton />}
        {!settingsOpen && <SettingsButton />}
      </div>

      {!isMac && <WindowControls />}
    </header>
  );
}
