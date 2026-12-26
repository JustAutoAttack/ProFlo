import type { Id } from "@/domain/library/library";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canRemoveFromSpace } from "@/modules/organization/spaces/spaceRules";
import { moveContentsOut } from "@/modules/organization/spaces/moveContentsOut";
import { removeFromSpace } from "@/modules/organization/spaces/removeFromSpace";
import { requestDelete } from "@/modules/safety/trash/deleteActions";
import { askExportProject } from "@/modules/safety/project-files/projectFiles";
import {
  placementsIn,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useLibraryStore } from "@/stores/library/library";
import type { Appearances, Library } from "./itemTypes";

export function ItemActions({
  library,
  object,
  placement,
  chosen,
  appearances,
  path,
  isHome,
}: {
  library: Library;
  object: LibraryObject;
  placement: Placement | undefined;
  chosen: boolean;
  appearances: Appearances;
  path: Id[];
  isHome: boolean;
}) {
  const space = object.kind === "space" ? object : null;
  const canRemove = placement
    ? canRemoveFromSpace(library, [placement.id], path)
    : false;

  // Links follow their original, so neither action is offered on one
  const original =
    placement &&
    (appearances.length <= 1 || appearances[0].id === placement.id);

  function remove() {
    if (!placement) return;
    requestDelete([placement.id]);
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {chosen && space && placement && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => useNavigationStore.getState().goTo(placement.id)}
          >
            Open
          </Button>
        )}
        {chosen &&
          space &&
          placement &&
          appearances.length <= 1 &&
          placementsIn(library, space.id).length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              title="Move everything inside out to where this space is, and remove the space."
              onClick={() => moveContentsOut(placement.id)}
            >
              Move contents out
            </Button>
          )}
        {chosen && placement && canRemove && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Move this out of its space, into the space around it."
            onClick={() => void removeFromSpace([placement.id], path)}
          >
            Remove from space
          </Button>
        )}
        {chosen && original && object.kind === "image" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Choose another picture. Linked copies change too."
            onClick={() =>
              void useLibraryStore.getState().replaceImage(object.id)
            }
          >
            Replace image…
          </Button>
        )}
        {chosen &&
          space &&
          !space.project &&
          !isHome &&
          placement &&
          appearances.length <= 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              title="Take this space out of where it is and make it a project."
              onClick={() =>
                void useLibraryStore.getState().convertToProject(placement.id)
              }
            >
              Convert to project
            </Button>
          )}
        {space && space.project && !isHome && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Save this project as a .pflop file."
            onClick={() => void askExportProject(space.id, space.title)}
          >
            <Download className="size-3.5" />
            Export project…
          </Button>
        )}
        {placement && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-destructive"
            onClick={remove}
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        )}
      </div>
      {isHome && (
        <p className="text-muted-foreground mt-2 text-[11px]">
          Home can’t be deleted.
        </p>
      )}
    </>
  );
}
