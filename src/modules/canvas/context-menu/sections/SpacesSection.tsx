import { MenuItem } from "@/components/MenuItem";
import { goToOriginal } from "@/modules/navigation/linked/navigateActions";
import { moveContentsOut } from "@/modules/organization/spaces/moveContentsOut";
import { removeFromSpace } from "@/modules/organization/spaces/removeFromSpace";
import { askExportProject } from "@/modules/safety/project-files/projectFiles";
import { openInNewViewport } from "@/modules/workspaces";
import { useLibraryStore } from "@/stores/library/library";
import { Heading } from "../Heading";
import type { MenuContext } from "../menuModel";

export function SpacesSection({ c }: { c: MenuContext }) {
  const { shortcut, run, model } = c;
  const {
    target,
    selected,
    pathIds,
    openable,
    canRemove,
    contentsOut,
    canConvert,
    single,
    exportable,
    exportObject,
    linkedTarget,
    projectable,
  } = model;
  return (
    <>
      <Heading>Spaces</Heading>
      {openable && (
        <MenuItem
          label="Open in new viewport"
          onClick={run(() =>
            openInNewViewport([...pathIds, Number(openable.spaceId)]),
          )}
        />
      )}
      {canRemove && (
        <MenuItem
          label="Remove from space"
          onClick={run(() => void removeFromSpace(selected, pathIds))}
        />
      )}
      {contentsOut && (
        <MenuItem
          label="Move contents out"
          onClick={run(() => {
            if (target) moveContentsOut(Number(target.id));
          })}
        />
      )}
      {canConvert && (
        <MenuItem
          label="Convert to space"
          shortcut={shortcut("organize.newSpaceFrom")}
          onClick={run(() => {
            if (single?.kind === "image") {
              void useLibraryStore.getState().convertToSpace(Number(single.id));
            } else {
              void useLibraryStore
                .getState()
                .moveToNewSpace(selected, "New space");
            }
          })}
        />
      )}
      {projectable && (
        <MenuItem
          label="Convert to project"
          onClick={run(() => {
            if (target) {
              void useLibraryStore
                .getState()
                .convertToProject(Number(target.id));
            }
          })}
        />
      )}
      {exportable && exportObject && (
        <MenuItem
          label="Export project…"
          onClick={run(
            () => void askExportProject(exportObject.id, exportObject.title),
          )}
        />
      )}
      {linkedTarget && (
        <MenuItem
          label="Go to original"
          onClick={run(() => {
            if (target) goToOriginal(Number(target.id));
          })}
        />
      )}
    </>
  );
}
