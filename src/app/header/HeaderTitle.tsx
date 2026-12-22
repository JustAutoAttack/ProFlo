import { useSettingsPage } from "@/modules/personalization/settings/pageStore";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";
import { EMPTY_PATH, useCanvasStore } from "@/stores/canvas/canvas";

/** The page or project name, with the space you are in under it. Never catches the pointer. */
export default function HeaderTitle() {
  const dashboard = useDashboardStore((state) => state.open);
  const project = useDashboardStore((state) => state.project);
  const settingsOpen = useSettingsPage((state) => state.open);
  const active = useCanvasStore((state) => state.active);
  const path = useCanvasStore((state) => state.paths[active] ?? EMPTY_PATH);
  const objects = useLibraryStore((state) => state.library.objects);

  const showProject = !dashboard && project !== null && !settingsOpen;
  const name = settingsOpen
    ? "Settings"
    : showProject
      ? (objects[project]?.title ?? "Project")
      : "Dashboard";
  const spaceId =
    path.length > 1 && path[0] === project ? path[path.length - 1] : null;
  const space =
    spaceId === null ? "Home" : (objects[spaceId]?.title ?? "Space");

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex h-12 flex-col items-center justify-center leading-tight">
      <span className="max-w-[40%] truncate text-sm font-medium">{name}</span>
      {showProject && (
        <span className="text-muted-foreground max-w-[40%] truncate text-[11px]">
          {space}
        </span>
      )}
    </div>
  );
}
