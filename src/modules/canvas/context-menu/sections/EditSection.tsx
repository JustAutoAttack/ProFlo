import { MenuItem } from "@/components/MenuItem";
import {
  copySelection,
  cutSelection,
  duplicateSelection,
  duplicateSelectionAsLink,
  moveSelectionHere,
  pasteAsLink,
  pasteClipboard,
} from "@/modules/editing/clipboard/clipboardActions";
import { requestDelete } from "@/modules/safety/trash/deleteActions";
import { useLibraryStore } from "@/stores/library/library";
import { isLinkPlacement } from "@/domain/library/library";
import { frameBounds } from "@/engine/geometry/items";
import { uprightAngle } from "@/engine/camera/turn";
import { useDefaultColors } from "@/engine/scene/defaultColors";
import { turnOf } from "@/stores/canvas/viewTurn";
import { copyAsImage } from "../../area/copyAsImage";
import { Heading } from "../Heading";
import type { MenuContext } from "../menuModel";

export function EditSection({ c }: { c: MenuContext }) {
  const { menu, store, camera, onRename, canvasId, path } = c.props;
  const colors = useDefaultColors();
  const library = useLibraryStore((state) => state.library);
  const { model, canPaste, shortcut, run, withTarget } = c;
  const { target, canRename, hasTarget, doomed, replaceable } = model;
  const links = doomed.filter((id) => isLinkPlacement(library, id));

  // A picture of just these items, square to the view
  function copyItemsAsImage() {
    const space = store.spaces[path[path.length - 1]];
    const items = space.items.filter((item) => doomed.includes(item.id));
    if (items.length === 0) return;
    const degrees = uprightAngle(turnOf(canvasId));
    const rect = frameBounds(
      items.map((item) => ({
        rect: item.home,
        rotation: item.rotation ?? 0,
      })),
      degrees,
    );
    void copyAsImage({
      store,
      space,
      items,
      rect,
      degrees,
      zoom: camera.zoom,
      colors,
    });
  }

  return (
    <>
      <Heading>Edit</Heading>
      {canRename && (
        <MenuItem
          label="Rename"
          shortcut={shortcut("organize.rename")}
          onClick={() => {
            if (!target || target.kind !== "space") return;
            onRename(
              target.spaceId,
              store.spaces[target.spaceId].title,
              camera.x + target.home.x * camera.zoom,
              camera.y + target.home.y * camera.zoom,
            );
          }}
        />
      )}
      {replaceable !== undefined && (
        <MenuItem
          label="Replace image…"
          onClick={run(
            () => void useLibraryStore.getState().replaceImage(replaceable),
          )}
        />
      )}
      {hasTarget && (
        <>
          <MenuItem
            label="Copy"
            shortcut={shortcut("clip.copy")}
            onClick={withTarget(copySelection)}
          />
          <MenuItem
            label="Cut"
            shortcut={shortcut("clip.cut")}
            onClick={withTarget(cutSelection)}
          />
          <MenuItem label="Copy as image" onClick={run(copyItemsAsImage)} />
          {links.length > 0 && (
            <MenuItem
              label="Make original"
              onClick={withTarget(
                () => void useLibraryStore.getState().makeOriginal(links),
              )}
            />
          )}
        </>
      )}
      {!target && hasTarget && (
        <MenuItem
          label="Move here"
          onClick={run(() => void moveSelectionHere(menu.world))}
        />
      )}
      {canPaste && (
        <>
          <MenuItem
            label="Paste"
            shortcut={shortcut("clip.paste")}
            onClick={run(() => void pasteClipboard(undefined, menu.world))}
          />
          <MenuItem
            label="Paste as link"
            shortcut={shortcut("clip.pasteLink")}
            onClick={run(() => void pasteAsLink(undefined, menu.world))}
          />
        </>
      )}
      {hasTarget && (
        <>
          <MenuItem
            label="Duplicate"
            shortcut={shortcut("clip.duplicate")}
            onClick={withTarget(() => void duplicateSelection())}
          />
          <MenuItem
            label="Duplicate as link"
            shortcut={shortcut("clip.duplicateLink")}
            onClick={withTarget(() => void duplicateSelectionAsLink())}
          />
          <MenuItem
            label={
              doomed.length > 1 ? `Delete ${doomed.length} items` : "Delete"
            }
            shortcut={shortcut("organize.delete")}
            onClick={run(() => requestDelete(doomed))}
          />
        </>
      )}
    </>
  );
}
