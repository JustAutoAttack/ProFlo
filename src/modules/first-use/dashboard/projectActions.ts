import type { Id } from "@/domain/library/library";
import { useConfirmStore } from "@/stores/ui/confirm";
import { useLibraryStore } from "@/stores/library/library";

/** Ask before deleting a project. The delete skips the Trash. */
export function askDeleteProject(id: Id, title: string) {
  useConfirmStore.getState().ask({
    title: `Delete ${title}?`,
    description:
      "Permanently deletes the project and everything in it. Not kept in the Trash.",
    confirmLabel: "Delete project",
    destructive: true,
    requireText: title,
    onConfirm: () => void useLibraryStore.getState().deleteProject(id),
  });
}
