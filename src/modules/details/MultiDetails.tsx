import type { Id } from "@/domain/library/library";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  canRemoveFromSpace,
  isOneGroup,
} from "@/modules/organization/spaces/spaceRules";
import { removeFromSpace } from "@/modules/organization/spaces/removeFromSpace";
import { requestDelete } from "@/modules/safety/trash/deleteActions";
import { useLibraryStore } from "@/stores/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { Developer } from "./Developer";

export function MultiDetails({ ids }: { ids: Id[] }) {
  const library = useLibraryStore((state) => state.library);
  const path = useNavigationStore((state) => state.path);

  // Group and Ungroup are one switch: only the one that applies is shown
  const grouped = isOneGroup(ids.map((id) => library.placements[id]?.group));
  const piled = ids.some((id) => library.placements[id]?.pile);
  const canRemove = canRemoveFromSpace(library, ids, path);

  return (
    <div>
      <div className="mb-4 text-sm">{ids.length} items selected</div>
      <div className="flex flex-col items-start gap-2">
        {grouped ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void useLibraryStore.getState().ungroup(ids)}
          >
            {piled ? "Unstack" : "Ungroup"}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void useLibraryStore.getState().group(ids)}
          >
            Group
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            void useLibraryStore.getState().moveToNewSpace(ids, "New space")
          }
        >
          Convert to space
        </Button>
        {canRemove && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Move these items out of this space, into the space around it."
            onClick={() => void removeFromSpace(ids, path)}
          >
            Remove from space
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-destructive"
          onClick={() => requestDelete(ids)}
        >
          <Trash2 className="size-3.5" />
          Delete all
        </Button>
      </div>
      <Developer rows={[["placement ids", ids.join(", ")]]} />
    </div>
  );
}
