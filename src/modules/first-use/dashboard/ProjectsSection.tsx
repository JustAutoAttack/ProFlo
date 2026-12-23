import { ArrowLeft, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  askExportProject,
  askImportProject,
} from "@/modules/safety/project-files/projectFiles";
import type { useFootprint } from "@/modules/safety/storage/useFootprint";
import { formatBytes } from "@/lib/format";
import type { Id } from "@/domain/library/library";
import { useAssetStore } from "@/stores/library/assets";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { NO_SIZES } from "./dashboardStats";
import { ProjectCard } from "./ProjectCard";
import { askDeleteProject } from "./projectActions";
import { useProjectSummaries } from "./useProjectSummaries";

/** The projects: import, create, and a card for each one. */
export function ProjectsSection({
  footprint,
  onEdit,
}: {
  footprint: ReturnType<typeof useFootprint>;
  onEdit: (id: Id) => void;
}) {
  const project = useDashboardStore((state) => state.project);
  const assets = useAssetStore((state) => state.assets);
  const projects = useProjectSummaries(footprint?.assets ?? NO_SIZES);

  const formatSize = (value: number) => (footprint ? formatBytes(value) : "…");

  return (
    <section className="bg-background/50 rounded-xl border p-4 shadow-sm backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Projects</h2>
        <div className="flex gap-2">
          {project !== null && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => useDashboardStore.getState().hide()}
            >
              <ArrowLeft className="size-3.5" />
              Back to project
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void askImportProject()}
          >
            <Upload className="size-3.5" />
            Import project
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => useDashboardStore.getState().beginNewProject()}
          >
            <Plus className="size-3.5" />
            New project
          </Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((item) => (
          <ProjectCard
            key={item.id}
            item={item}
            cover={item.cover ? assets[item.cover] : undefined}
            formatSize={formatSize}
            onEnter={() => useDashboardStore.getState().enter(item.id)}
            onExport={() => void askExportProject(item.id, item.title)}
            onEdit={() => onEdit(item.id)}
            onDelete={() => askDeleteProject(item.id, item.title)}
          />
        ))}
      </div>
      {projects.length === 0 && (
        <p className="text-muted-foreground pt-3 text-sm">No projects yet.</p>
      )}
    </section>
  );
}
