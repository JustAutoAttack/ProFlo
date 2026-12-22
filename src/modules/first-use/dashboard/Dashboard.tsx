import { useState } from "react";
import StorageOverview from "@/modules/safety/storage/StorageOverview";
import { useFootprint } from "@/modules/safety/storage/useFootprint";
import type { Id } from "@/domain/library/library";
import { openBackupManager } from "@/stores/backup/backupUi";
import { useSettingsStore } from "@/stores/settings/settings";
import BackgroundMenu from "./BackgroundMenu";
import { DashboardBackdrop } from "./DashboardBackdrop";
import { NewProjectDialog } from "./NewProjectDialog";
import ProjectEditor from "./ProjectEditor";
import { ProjectsSection } from "./ProjectsSection";
import { useDashboardEscape } from "./useDashboardEscape";

/** The dashboard page: projects, then storage, then integrations. */
export default function Dashboard() {
  const profileName = useSettingsStore((state) => state.settings.profileName);
  const footprint = useFootprint();
  const [editing, setEditing] = useState<Id | null>(null);

  useDashboardEscape();

  return (
    <div className="absolute inset-0 z-40">
      <DashboardBackdrop />

      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="bg-background/50 min-w-0 truncate rounded-xl border px-4 py-2 text-lg font-semibold shadow-sm backdrop-blur-md">
              {profileName ? `Welcome back, ${profileName}` : "Welcome back"}
            </h1>
            <BackgroundMenu />
          </div>

          <ProjectsSection footprint={footprint} onEdit={setEditing} />

          <section className="bg-background/50 rounded-xl border p-4 shadow-sm backdrop-blur-md">
            <StorageOverview
              footprint={footprint}
              onManage={openBackupManager}
            />
          </section>

          <section className="bg-card/50 rounded-xl border p-4 shadow-sm backdrop-blur-md">
            <h2 className="mb-1 text-base font-semibold">Integrations</h2>
            <p className="text-muted-foreground text-sm">Nothing connected.</p>
          </section>
        </div>
      </div>

      <NewProjectDialog />

      {editing !== null && (
        <ProjectEditor id={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
