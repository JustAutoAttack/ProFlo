import { formatBytes, plural } from "@/lib/format";
import {
  inspectProject,
  exportProject,
  pickProjectFile,
  projectExportSummary,
  type ProjectPreview,
} from "@/ipc/project";
import type { Id } from "@/domain/library/library";
import { useConfirmStore } from "@/stores/ui/confirm";
import { pushEvent } from "@/stores/ui/feed";
import { useLibraryStore } from "@/stores/library/library";

/** True for a path that names a project file. */
export function isProjectFile(path: string): boolean {
  return path.toLowerCase().endsWith(".pflop");
}

function describePreview(preview: ProjectPreview): string {
  const made =
    preview.createdAt > 0
      ? `Made ${new Date(preview.createdAt * 1000).toLocaleString()} by ProFlo ${preview.appVersion}`
      : `Made by ProFlo ${preview.appVersion}`;
  const outside =
    preview.outside > 0
      ? ` ${plural(preview.outside, "item")} came from outside the project through links and arrive as ordinary copies.`
      : "";
  return (
    `${made} (${formatBytes(preview.bytes)}). It holds ${plural(preview.items, "item")} and ${plural(preview.images, "image")}.${outside} ` +
    "It is added as a new project, named with a number if the name is taken. Nothing you already have is changed, and one undo removes it."
  );
}

/**
 * Starts an export: says what the file will hold, including anything that came in through
 * links from outside the project, then asks where to save it.
 */
export async function askExportProject(id: Id, title: string): Promise<void> {
  try {
    const summary = await projectExportSummary(id);
    const outside =
      summary.outside > 0
        ? ` ${plural(summary.outside, "item")} in it also ${summary.outside === 1 ? "lives" : "live"} outside the project, linked in. Those are included as ordinary copies.`
        : "";
    useConfirmStore.getState().ask({
      title: `Export ${title}?`,
      description:
        `The file holds ${plural(summary.items, "item")} and ${plural(summary.images, "image")}, with the tags used on them. ` +
        `It never holds the Trash, drafts, other projects or settings.${outside}`,
      confirmLabel: "Choose where to save…",
      onConfirm: () => {
        void (async () => {
          try {
            const path = await exportProject(id);
            if (path) pushEvent(`Exported ${title}`);
          } catch (error) {
            pushEvent(String(error), "error");
          }
        })();
      },
    });
  } catch (error) {
    pushEvent(String(error), "error");
  }
}

/**
 * Starts an import: picks a file (unless one is given), checks it, and shows what it holds.
 * Nothing changes until the person confirms. A file that cannot be used says why.
 */
export async function askImportProject(known?: string): Promise<void> {
  try {
    const path = known ?? (await pickProjectFile());
    if (!path) return;
    const preview = await inspectProject(path);
    useConfirmStore.getState().ask({
      title: `Import ${preview.title || "this project"}?`,
      description: describePreview(preview),
      confirmLabel: "Import",
      onConfirm: () => {
        void useLibraryStore.getState().importProject(path);
      },
    });
  } catch (error) {
    pushEvent(String(error), "error");
  }
}
