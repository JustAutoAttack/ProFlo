import type { RefObject } from "react";
import { MenuItem } from "@/components/MenuItem";
import { MenuSeparator } from "@/components/MenuSeparator";
import {
  copySelection,
  cutSelection,
  duplicateSelection,
  duplicateSelectionAsLink,
  pasteAsLink,
  pasteClipboard,
} from "@/modules/editing/clipboard/clipboardActions";
import { moveContentsOut } from "@/modules/organization/spaces/moveContentsOut";
import { requestDelete } from "@/modules/safety/trash/deleteActions";
import { openInNewViewport, pathToSpace } from "@/modules/workspaces";
import { askExportProject } from "@/modules/safety/project-files/projectFiles";
import {
  ROOT_ID,
  appearancesOf,
  isLinkPlacement,
  placementsIn,
  type Id,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import { useClipboardStore } from "@/stores/canvas/clipboard";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";
import type { MenuState } from "./types";

type Props = {
  menu: MenuState;
  menuRef: RefObject<HTMLDivElement | null>;
  target: Placement | null;
  targetObject: LibraryObject | null;
  selectedPlacements: Id[];
  anyGrouped: boolean;
  setMenu: (menu: null) => void;
  setRenaming: (object: Id) => void;
  createSpace: () => void;
};

export function TreeMenu({
  menu,
  menuRef,
  target,
  targetObject,
  selectedPlacements,
  anyGrouped,
  setMenu,
  setRenaming,
  createSpace,
}: Props) {
  const library = useLibraryStore((state) => state.library);
  const canPaste = useClipboardStore((state) => state.mode !== null);
  const run = (action: () => void) => () => {
    setMenu(null);
    action();
  };

  // Delete acts on the selection if you clicked inside it, otherwise on what you clicked
  const doomed =
    target && !selectedPlacements.includes(target.id)
      ? [target.id]
      : selectedPlacements;
  const isSpace = target !== null && targetObject?.kind === "space";
  const holdsItems =
    targetObject?.kind === "space" &&
    placementsIn(library, targetObject.id).length > 0;
  // Paste goes into the right-clicked space, or into the space you are standing in
  const pasteInto = isSpace && targetObject ? targetObject.id : undefined;
  // Only a project can be exported; a space inside one goes out with its project
  const projectTarget =
    targetObject?.kind === "space" && targetObject.project
      ? targetObject
      : null;

  // Both act on the one item that was clicked
  const original = target !== null && !isLinkPlacement(library, target.id);
  const canReplace = original && targetObject?.kind === "image";
  const canMakeProject =
    original &&
    targetObject?.kind === "space" &&
    !targetObject.project &&
    appearancesOf(library, targetObject.id).length <= 1;

  function openViewport(space: Id) {
    const root = useDashboardStore.getState().project ?? ROOT_ID;
    const path = pathToSpace(root, space, (id) =>
      placementsIn(library, id)
        .map((placement) => placement.object)
        .filter((object) => library.objects[object]?.kind === "space"),
    );
    if (path) openInNewViewport(path);
  }

  return (
    <div
      ref={menuRef}
      className="bg-popover text-popover-foreground fixed z-50 min-w-52 rounded-md border p-1 text-sm shadow-md"
      style={{
        left: Math.min(menu.x, window.innerWidth - 230),
        top: Math.min(menu.y, window.innerHeight - 460),
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <MenuItem label="New space" onClick={run(createSpace)} />
      {isSpace && targetObject && (
        <MenuItem
          label="Open in new viewport"
          onClick={run(() => openViewport(targetObject.id))}
        />
      )}
      <MenuItem
        label="Rename"
        disabled={!targetObject}
        onClick={run(() => {
          if (targetObject) setRenaming(targetObject.id);
        })}
      />
      {canReplace && targetObject && (
        <MenuItem
          label="Replace image…"
          onClick={run(
            () =>
              void useLibraryStore.getState().replaceImage(targetObject.id),
          )}
        />
      )}
      {canMakeProject && target && (
        <MenuItem
          label="Convert to project"
          onClick={run(
            () => void useLibraryStore.getState().convertToProject(target.id),
          )}
        />
      )}
      <MenuSeparator />
      <MenuItem
        label="Copy"
        disabled={selectedPlacements.length === 0}
        onClick={run(copySelection)}
      />
      <MenuItem
        label="Cut"
        disabled={selectedPlacements.length === 0}
        onClick={run(cutSelection)}
      />
      <MenuItem
        label="Paste"
        disabled={!canPaste}
        onClick={run(() => void pasteClipboard(pasteInto))}
      />
      <MenuItem
        label="Paste as link"
        disabled={!canPaste}
        onClick={run(() => void pasteAsLink(pasteInto))}
      />
      <MenuItem
        label="Duplicate"
        disabled={selectedPlacements.length === 0}
        onClick={run(() => void duplicateSelection())}
      />
      <MenuItem
        label="Duplicate as link"
        disabled={selectedPlacements.length === 0}
        onClick={run(() => void duplicateSelectionAsLink())}
      />
      <MenuSeparator />
      <MenuItem
        label={doomed.length > 1 ? `Delete ${doomed.length} items` : "Delete"}
        disabled={doomed.length === 0}
        onClick={run(() => requestDelete(doomed))}
      />
      <MenuSeparator />
      <MenuItem
        label="Group"
        disabled={selectedPlacements.length < 2}
        onClick={run(
          () => void useLibraryStore.getState().group(selectedPlacements),
        )}
      />
      <MenuItem
        label="Ungroup"
        disabled={!anyGrouped}
        onClick={run(
          () => void useLibraryStore.getState().ungroup(selectedPlacements),
        )}
      />
      <MenuSeparator />
      <MenuItem
        label="Put selection in a new space"
        disabled={selectedPlacements.length === 0}
        onClick={run(
          () =>
            void useLibraryStore
              .getState()
              .moveToNewSpace(selectedPlacements, "New space"),
        )}
      />
      <MenuItem
        label="Move contents out of this space"
        disabled={!isSpace || !holdsItems}
        onClick={run(() => {
          if (target) moveContentsOut(target.id);
        })}
      />
      <MenuItem
        label={
          targetObject?.kind === "space" && targetObject.hideInTree
            ? "Show contents in tree"
            : "Hide contents in tree"
        }
        disabled={!isSpace}
        onClick={run(() => {
          if (targetObject?.kind === "space") {
            void useLibraryStore
              .getState()
              .setHideInTree(targetObject.id, !targetObject.hideInTree);
          }
        })}
      />
      {projectTarget && (
        <>
          <MenuSeparator />
          <MenuItem
            label="Export project…"
            onClick={run(
              () =>
                void askExportProject(projectTarget.id, projectTarget.title),
            )}
          />
        </>
      )}
    </div>
  );
}
