import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trashedPlacements } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import { openTrash } from "@/stores/backup/trashUi";

/** Opens the Trash. Looks filled in when there is something in it. */
export default function TrashButton() {
  const count = useLibraryStore(
    (state) => trashedPlacements(state.library).length,
  );
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Trash"
      title={count > 0 ? `Trash (${count})` : "Trash"}
      onClick={openTrash}
    >
      <Trash2
        className={`size-3.5 ${count > 0 ? "" : "text-muted-foreground"}`}
      />
    </Button>
  );
}
