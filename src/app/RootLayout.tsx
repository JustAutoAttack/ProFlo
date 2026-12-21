import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  IconAccentSync,
  LookSync,
  SettingsSync,
} from "@/modules/personalization/settings";
import BackupEvents from "@/modules/safety/backup/BackupEvents";
import FirstRunSetup from "@/modules/first-use/wizard/FirstRunSetup";
import LifecycleEvents from "@/modules/app-behavior/lifecycle/LifecycleEvents";
import UpdateDialog from "@/modules/app-behavior/updates/UpdateDialog";
import BackupManagerDialog from "@/modules/safety/backup/BackupManagerDialog";
import ChangelogDialog from "@/modules/personalization/changelog/ChangelogDialog";
import UpdateEvents from "@/modules/app-behavior/updates/UpdateEvents";
import PersistSync from "./sync/PersistSync";
import WindowSync from "@/modules/app-behavior/window/WindowSync";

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
