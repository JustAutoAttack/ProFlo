import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  IconAccentSync,
  LookSync,
  SettingsSync,
} from "@/features/personalization/settings";
import BackupEvents from "@/features/safety/backup/BackupEvents";
import FirstRunSetup from "@/features/first-use/wizard/FirstRunSetup";
import LifecycleEvents from "@/features/app-behavior/lifecycle/LifecycleEvents";
import UpdateDialog from "@/features/app-behavior/updates/UpdateDialog";
import BackupManagerDialog from "@/features/safety/backup/BackupManagerDialog";
import ChangelogDialog from "@/features/personalization/changelog/ChangelogDialog";
import UpdateEvents from "@/features/app-behavior/updates/UpdateEvents";
import PersistSync from "./sync/PersistSync";
import WindowSync from "@/features/app-behavior/window/WindowSync";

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
