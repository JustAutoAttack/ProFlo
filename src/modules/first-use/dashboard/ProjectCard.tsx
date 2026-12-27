import type { ComponentProps } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import { totalBytes, totalCount, type ProjectSummary } from "./dashboardStats";
import { KindIcon } from "./KindIcon";
import { ProjectStatLine } from "./ProjectStatLine";

type CoverAsset = ComponentProps<typeof CoverImage>["asset"];

/** One project: its cover, what it holds, and its actions. */
export function ProjectCard({
  item,
  cover,
  formatSize,
  onEnter,
  onExport,
  onEdit,
  onDelete,
}: {
  item: ProjectSummary;
  cover: CoverAsset | undefined;
  formatSize: (bytes: number) => string;
  onEnter: () => void;
  onExport: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { counts } = item;
  return (
    <div className="bg-card hover:bg-accent/50 relative flex flex-col overflow-hidden rounded-lg border">
      <button
        type="button"
        className="flex min-w-0 flex-1 text-left"
        onClick={onEnter}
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
            <KindIcon kind="project" className="text-muted-foreground size-6" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 pl-4">
          <span className="truncate font-medium">{item.title}</span>
          <ProjectStatLine
            kind="images"
            count={counts.images}
            size={formatSize(counts.bytes)}
          />
          <ProjectStatLine
            kind="texts"
            count={counts.texts}
            size={formatSize(counts.textBytes)}
          />
          <ProjectStatLine
            kind="drawings"
            count={counts.drawings}
            size={formatSize(counts.drawingBytes)}
          />
          <ProjectStatLine
            kind="shapes"
            count={counts.shapes}
            size={formatSize(counts.shapeBytes)}
          />
          <ProjectStatLine kind="spaces" count={counts.spaces} />
        </span>
      </button>
      <div className="text-muted-foreground flex items-center justify-between gap-2 border-t py-1 pr-2 pl-4 text-xs">
        <span className="truncate">
          Total · {totalCount(counts)} · {formatSize(totalBytes(counts))}
        </span>
        <div className="flex shrink-0 gap-0.5">
          <button
            type="button"
            aria-label={`Export ${item.title}`}
            className="text-muted-foreground hover:bg-accent hover:text-foreground flex h-7 items-center gap-1 rounded px-2"
            onClick={onExport}
          >
            <Download className="size-3.5" />
            Export
          </button>
          <button
            type="button"
            aria-label={`Edit ${item.title}`}
            title="Edit"
            className="text-muted-foreground hover:bg-accent hover:text-foreground flex size-7 items-center justify-center rounded"
            onClick={onEdit}
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${item.title}`}
            title="Delete project"
            className="text-muted-foreground hover:bg-destructive/15 hover:text-destructive flex size-7 items-center justify-center rounded"
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
