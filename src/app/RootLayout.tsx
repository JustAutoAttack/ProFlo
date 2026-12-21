import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { IconAccentSync, LookSync, SettingsSync } from "@/features/settings";
import BackupEvents from "@/features/backup/BackupEvents";
import FirstRunSetup from "@/features/first-use/wizard/FirstRunSetup";
import LifecycleEvents from "@/features/lifecycle/LifecycleEvents";
import UpdateDialog from "@/features/updates/UpdateDialog";
import BackupManagerDialog from "@/features/backup/BackupManagerDialog";
import ChangelogDialog from "@/features/settings/ChangelogDialog";
import UpdateEvents from "@/features/updates/UpdateEvents";
import PersistSync from "./sync/PersistSync";
import WindowSync from "@/features/window/WindowSync";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <SettingsSync />
      <LookSync />
      <IconAccentSync />
      <PersistSync />
      <WindowSync />
      <BackupEvents />
      <LifecycleEvents />
      <UpdateEvents />
      <FirstRunSetup>{children}</FirstRunSetup>
      <UpdateDialog />
      <BackupManagerDialog />
      <ChangelogDialog />
    </TooltipProvider>
  );
}
