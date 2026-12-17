import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trashedPlacements, type Id } from "@/model/library";
import { useConfirmStore } from "@/stores/confirm";
import { useLibraryStore } from "@/stores/library";
import { useSelectionStore } from "@/stores/selection";
import { useTrashUiStore } from "@/stores/trashUi";
import { countContents } from "./actions";

type Row = { id: Id; title: string; detail: string };

const DESTRUCTIVE =
  "hover:bg-destructive/15 hover:text-destructive hover:border-destructive/40";

const items = (count: number) => `${count} item${count === 1 ? "" : "s"}`;

/** What has been deleted, with ways to bring it back or remove it for good. */
export default function TrashDialog() {
  const open = useTrashUiStore((state) => state.open);
  const setOpen = useTrashUiStore((state) => state.setOpen);
  const library = useLibraryStore((state) => state.library);
  const space = useSelectionStore((state) => state.space);

  const rows = useMemo<Row[]>(
    () =>
      trashedPlacements(library).map((placement) => {
        const object = library.objects[placement.object];
        const count =
          object?.kind === "space" ? countContents(library, object.id) : 0;
        return {
          id: placement.id,
          title: object?.title || "Untitled",
          detail:
            object?.kind === "space"
              ? `Space, ${items(count)} inside`
              : object?.kind === "text"
                ? "Text"
                : object?.kind === "drawing"
                  ? "Drawing"
                  : "Image",
        };
      }),
    [library],
  );
  const here = library.objects[space]?.title || "Home";

  function restore(id: Id) {
    void useLibraryStore.getState().restoreFromTrash([id], space);
  }

  function removeForever(row: Row) {
    useConfirmStore.getState().ask({
      title: `Delete “${row.title}” for good?`,
      description:
        "This removes it, and everything inside it, from the library. This cannot be undone, and unused image files are deleted. Undo history is cleared.",
      confirmLabel: "Delete forever",
      destructive: true,
      onConfirm: () => void useLibraryStore.getState().deleteForever([row.id]),
    });
  }

  function emptyAll() {
    useConfirmStore.getState().ask({
      title: "Empty the Trash?",
      description: `${items(rows.length)} will be removed for good, along with everything inside them. This cannot be undone, and unused image files are deleted. Undo history is cleared.`,
      confirmLabel: "Empty Trash",
      destructive: true,
      onConfirm: () => {
        setOpen(false);
        void useLibraryStore.getState().emptyTrash();
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Trash</DialogTitle>
          <DialogDescription>
            {rows.length === 0
              ? "Nothing here. Deleted items wait here until you remove them for good."
              : `Restore puts an item back where it was deleted from. If that space is gone, it goes into “${here}”, the space you are in.`}
          </DialogDescription>
        </DialogHeader>
        {rows.length > 0 && (
          <>
            <ul className="max-h-80 space-y-1 overflow-auto">
              {rows.map((row) => (
                <li
                  data-trash-item
                  key={row.id}
                  className="flex items-center gap-2 rounded-md border px-2 py-1.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{row.title}</div>
                    <div className="text-muted-foreground truncate text-xs">
                      {row.detail}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => restore(row.id)}
                  >
                    Restore
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={DESTRUCTIVE}
                    onClick={() => removeForever(row)}
                  >
                    Delete forever
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex justify-end">
              <Button size="sm" onClick={emptyAll}>
                Empty Trash
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
