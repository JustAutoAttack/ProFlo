import { enterNewProject } from "@/features/panels/newProject";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Box,
  Download,
  Folder,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import { CoverImage } from "@/canvas/renderer/CoverImage";
import { Button } from "@/components/ui/button";
import {
  lastBackupTime,
  libraryFootprint,
  type Footprint,
} from "@/ipc/dashboard";
import {
  placementsIn,
  ROOT_ID,
  trashId,
  type Id,
  type LibraryState,
} from "@/model/library";
import { useAssetStore } from "@/stores/assets";
import { useConfirmStore } from "@/stores/confirm";
import { useDashboardStore } from "@/stores/dashboard";
import { useDashboardBgStore } from "@/stores/dashboardBg";
import { useLibraryStore } from "@/stores/library";
import { useSettingsStore } from "@/stores/settings";
import BackgroundMenu from "./BackgroundMenu";
import { formatBytes, timeAgo } from "./format";
import ProjectEditor from "./ProjectEditor";
import {
  askExportProject,
  askImportProject,
} from "@/features/projects/projectFiles";
import { tally, type Counts, type Described } from "./stats";

const NO_SIZES: Record<string, number> = {};

type Kind = "project" | "images" | "texts" | "drawings" | "spaces" | "trash";

const LABELS: Record<Kind, string> = {
  project: "Projects",
  images: "Images",
  texts: "Text",
  drawings: "Drawings",
  spaces: "Spaces",
  trash: "Trash",
};

/** One icon per kind of thing, used everywhere a kind is named. */
function iconFor(kind: Kind, className: string): ReactNode {
  switch (kind) {
    case "project":
      return <Folder className={className} />;
    case "images":
      return <ImageIcon className={className} />;
    case "texts":
      return <Type className={className} />;
    case "drawings":
      return <Pencil className={className} />;
    case "spaces":
      return <Box className={className} />;
    case "trash":
      return <Trash2 className={className} />;
  }
}

function countsFor(
  library: LibraryState,
  root: Id,
  sizes: Record<string, number>,
): Counts {
  return tally(
    root,
    (space) =>
      placementsIn(library, space).map((placement) => placement.object),
    (id): Described | null => {
      const object = library.objects[id];
      if (!object) return null;
      return {
        kind: object.kind,
        asset: object.kind === "image" ? object.assetId : undefined,
        size:
          object.kind === "text" || object.kind === "drawing"
            ? (object.data?.length ?? 0)
            : undefined,
      };
    },
    sizes,
  );
}

function loadAll() {
  return Promise.all([
    libraryFootprint().catch(() => null),
    lastBackupTime().catch(() => null),
  ]);
}

/** Icon on the left; name, count and storage on the right. */
function Stat({
  kind,
  count,
  size,
}: {
  kind: Kind;
  count: number;
  size?: string;
}) {
  return (
    <div className="bg-card flex items-center gap-3 rounded-lg border p-3">
      <span className="bg-muted text-muted-foreground flex size-11 shrink-0 items-center justify-center rounded-md">
        {iconFor(kind, "size-5")}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{LABELS[kind]}</span>
        <span className="text-muted-foreground text-xs">{count}</span>
        <span className="text-muted-foreground text-xs">{size ?? "—"}</span>
      </div>
    </div>
  );
}

/** Icon, count and storage, on a line of its own, for a project card. */
function Line({
  kind,
  count,
  size,
}: {
  kind: Kind;
  count: number;
  size?: string;
}) {
  return (
    <span
      className="text-muted-foreground grid grid-cols-[0.875rem_2.5rem_1fr] items-center gap-2 text-xs whitespace-nowrap tabular-nums"
      title={LABELS[kind]}
    >
      {iconFor(kind, "size-3.5")}
      <span>{count}</span>
      <span>{size ?? "—"}</span>
    </span>
  );
}

/** The dashboard page: storage, projects, backup and integrations. */
export default function Dashboard() {
  const library = useLibraryStore((state) => state.library);
  const project = useDashboardStore((state) => state.project);
  const naming = useDashboardStore((state) => state.naming);
  const profileName = useSettingsStore((state) => state.settings.profileName);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Id | null>(null);
  const assets = useAssetStore((state) => state.assets);
  const backgroundColor = useDashboardBgStore((state) => state.color);
  const backgroundFit = useDashboardBgStore((state) => state.fit);
  const rootObject = library.objects[ROOT_ID];
  const backgroundImage =
    rootObject?.kind === "space" && rootObject.cover
      ? assets[rootObject.cover]
      : undefined;
  const [footprint, setFootprint] = useState<Footprint | null>(null);
  const [lastBackup, setLastBackup] = useState<number | null | undefined>(
    undefined,
  );
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const backupVersion = useDashboardStore((state) => state.backupVersion);
  // The background's real width, so a bigger window gets a sharper copy of the image
  const backdrop = useRef<HTMLDivElement>(null);
  const [backdropWidth, setBackdropWidth] = useState(1600);

  useEffect(() => {
    const node = backdrop.current;
    if (!node) return;
    const update = () => setBackdropWidth(Math.round(node.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    void useDashboardBgStore.getState().load();
  }, []);

  useEffect(() => {
    let live = true;
    void loadAll().then(([sizes, backup]) => {
      if (!live) return;
      setFootprint(sizes);
      setLastBackup(backup);
      setNow(Math.floor(Date.now() / 1000));
    });
    return () => {
      live = false;
    };
  }, [library, backupVersion]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (useDashboardStore.getState().naming) return;
      // A confirmation on top takes the Escape first
      if (document.querySelectorAll('[role="dialog"]').length > 1) return;
      useDashboardStore.getState().hide();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const sizes = footprint?.assets ?? NO_SIZES;
  const { projects, total } = useMemo(() => {
    const list: {
      id: Id;
      title: string;
      cover: string | null;
      counts: Counts;
    }[] = [];
    for (const object of Object.values(library.objects)) {
      if (object.kind !== "space" || !object.project) continue;
      list.push({
        id: object.id,
        title: object.title,
        cover: object.cover ?? null,
        counts: countsFor(library, object.id, sizes),
      });
    }
    list.sort((a, b) => a.id - b.id);
    const sum: Counts = {
      spaces: 0,
      images: 0,
      texts: 0,
      drawings: 0,
      bytes: 0,
      textBytes: 0,
      drawingBytes: 0,
    };
    for (const item of list) {
      sum.spaces += item.counts.spaces;
      sum.images += item.counts.images;
      sum.texts += item.counts.texts;
      sum.drawings += item.counts.drawings;
      sum.bytes += item.counts.bytes;
      sum.textBytes += item.counts.textBytes;
      sum.drawingBytes += item.counts.drawingBytes;
    }
    return { projects: list, total: sum };
  }, [library, sizes]);

  const imageBytes = Object.values(sizes).reduce((sum, size) => sum + size, 0);
  const trash = trashId(library);
  const trashed = trash === null ? null : countsFor(library, trash, sizes);
  const storage = footprint
    ? imageBytes + footprint.thumbnails + footprint.database
    : null;
  const bytes = (value: number) => (footprint ? formatBytes(value) : "…");

  function cancelNaming() {
    setName("");
    useDashboardStore.getState().stopNaming();
  }

  function askDelete(id: Id, title: string) {
    useConfirmStore.getState().ask({
      title: `Delete ${title}?`,
      description:
        "This permanently deletes the project and everything in it. It cannot be undone and is not kept in the Trash. The only way back is restoring a backup.",
      confirmLabel: "Delete project",
      destructive: true,
      requireText: title,
      onConfirm: () => void useLibraryStore.getState().deleteProject(id),
    });
  }

  async function createProject() {
    const title = name.trim();
    if (!title) return;
    const id = await useLibraryStore.getState().createProject(title);
    setName("");
    useDashboardStore.getState().stopNaming();
    if (id !== null) enterNewProject(id);
  }

  return (
    <div className="absolute inset-0 z-40">
      <div
        ref={backdrop}
        className="absolute inset-0 overflow-hidden bg-[var(--dock-backdrop)]"
        style={backgroundColor ? { backgroundColor } : undefined}
      >
        {backgroundImage && (
          <CoverImage
            asset={backgroundImage}
            screenWidth={backdropWidth}
            opacity={1}
            radius={0}
            fit={backgroundFit}
          />
        )}
      </div>

      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="bg-background/50 min-w-0 truncate rounded-xl border px-4 py-2 text-lg font-semibold shadow-sm backdrop-blur-md">
              {profileName ? `Welcome back, ${profileName}` : "Welcome back"}
            </h1>
            <BackgroundMenu />
          </div>

          <section className="bg-background/50 rounded-xl border p-4 shadow-sm backdrop-blur-md">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold">Storage</h2>
              <span className="text-base font-semibold">
                {storage === null ? "…" : formatBytes(storage)}
              </span>
            </div>
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Stat kind="project" count={projects.length} />
                <Stat
                  kind="images"
                  count={total.images}
                  size={bytes(Math.max(0, imageBytes - (trashed?.bytes ?? 0)))}
                />
                <Stat
                  kind="texts"
                  count={total.texts}
                  size={bytes(total.textBytes)}
                />
                <Stat
                  kind="drawings"
                  count={total.drawings}
                  size={bytes(total.drawingBytes)}
                />
                <Stat kind="spaces" count={total.spaces} />
                <Stat
                  kind="trash"
                  count={
                    trashed
                      ? trashed.images +
                        trashed.texts +
                        trashed.drawings +
                        trashed.spaces
                      : 0
                  }
                  size={bytes(
                    trashed
                      ? trashed.bytes + trashed.textBytes + trashed.drawingBytes
                      : 0,
                  )}
                />
              </div>
              {footprint && (
                <p className="text-muted-foreground text-[11px]">
                  Images {formatBytes(imageBytes)} · Previews{" "}
                  {formatBytes(footprint.thumbnails)} · Database{" "}
                  {formatBytes(footprint.database)}
                </p>
              )}
            </div>
          </section>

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
                  title="Add a project from a .pflop file"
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
              {projects.map((item) => {
                const cover = item.cover ? assets[item.cover] : undefined;
                const count =
                  item.counts.images +
                  item.counts.texts +
                  item.counts.drawings +
                  item.counts.spaces;
                const size =
                  item.counts.bytes +
                  item.counts.textBytes +
                  item.counts.drawingBytes;
                return (
                  <div
                    key={item.id}
                    className="bg-card hover:bg-accent/50 relative flex flex-col overflow-hidden rounded-lg border"
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 text-left"
                      onClick={() =>
                        useDashboardStore.getState().enter(item.id)
                      }
                    >
                      <span className="bg-muted relative m-3 mr-0 flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-md">
                        {cover ? (
                          <CoverImage
                            asset={cover}
                            screenWidth={256}
                            opacity={1}
                            radius={0}
                          />
                        ) : (
                          iconFor("project", "text-muted-foreground size-6")
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 pl-4">
                        <span className="truncate font-medium">
                          {item.title}
                        </span>
                        <Line
                          kind="images"
                          count={item.counts.images}
                          size={bytes(item.counts.bytes)}
                        />
                        <Line
                          kind="texts"
                          count={item.counts.texts}
                          size={bytes(item.counts.textBytes)}
                        />
                        <Line
                          kind="drawings"
                          count={item.counts.drawings}
                          size={bytes(item.counts.drawingBytes)}
                        />
                        <Line kind="spaces" count={item.counts.spaces} />
                      </span>
                    </button>
                    <div className="text-muted-foreground flex items-center justify-between gap-2 border-t py-1 pr-2 pl-4 text-xs">
                      <span className="truncate">
                        Total · {count} · {bytes(size)}
                      </span>
                      <div className="flex shrink-0 gap-0.5">
                        <button
                          type="button"
                          aria-label={`Export ${item.title}`}
                          title="Export project as a .pflop file"
                          className="text-muted-foreground hover:bg-accent hover:text-foreground flex h-7 items-center gap-1 rounded px-2"
                          onClick={() =>
                            void askExportProject(item.id, item.title)
                          }
                        >
                          <Download className="size-3.5" />
                          Export
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${item.title}`}
                          title="Edit name and thumbnail"
                          className="text-muted-foreground hover:bg-accent hover:text-foreground flex size-7 items-center justify-center rounded"
                          onClick={() => setEditing(item.id)}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          title="Delete project"
                          className="text-muted-foreground hover:bg-destructive/15 hover:text-destructive flex size-7 items-center justify-center rounded"
                          onClick={() => askDelete(item.id, item.title)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {projects.length === 0 && (
              <p className="text-muted-foreground pt-3 text-sm">
                No projects yet. Create one to start working.
              </p>
            )}
          </section>

          <div className="grid gap-3 md:grid-cols-2">
            <section className="bg-card/50 rounded-xl border p-4 shadow-sm backdrop-blur-md">
              <h2 className="mb-1 text-base font-semibold">Backup</h2>
              <p className="text-muted-foreground text-sm">
                {lastBackup === undefined
                  ? "…"
                  : lastBackup === null
                    ? "No backup yet."
                    : `Last backup ${timeAgo(lastBackup, now)} (${new Date(lastBackup * 1000).toLocaleString()}).`}
              </p>
              <p className="text-muted-foreground pt-2 text-xs">
                Back up and restore are in Settings, under Library.
              </p>
            </section>
            <section className="bg-card/50 rounded-xl border p-4 shadow-sm backdrop-blur-md">
              <h2 className="mb-1 text-base font-semibold">Integrations</h2>
              <p className="text-muted-foreground text-sm">
                Nothing is connected. Services you connect for sharing will show
                up here.
              </p>
            </section>
          </div>
        </div>
      </div>

      {naming && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40">
          <form
            className="bg-card flex w-80 flex-col gap-3 rounded-lg border p-4 shadow-lg"
            onSubmit={(event) => {
              event.preventDefault();
              void createProject();
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                cancelNaming();
              }
            }}
          >
            <h2 className="text-sm font-medium">New project</h2>
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Project name"
              aria-label="Project name"
              className="bg-background focus:ring-ring rounded border px-2 py-1.5 text-sm outline-none focus:ring-1"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelNaming}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={!name.trim()}>
                Create and open
              </Button>
            </div>
          </form>
        </div>
      )}

      {editing !== null && (
        <ProjectEditor id={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
