import { MenuItem } from "@/components/MenuItem";
import { SHAPE_LABEL, SHAPE_TYPES } from "@/domain/canvas/shapes";
import { createShape } from "@/engine/viewport/tools/shapeTool";
import { Flyout } from "../Flyout";
import { Heading } from "../Heading";
import type { MenuContext } from "../menuModel";

export function AddSection({ c }: { c: MenuContext }) {
  const {
    menu,
    onNewSpace,
    onNewText,
    onNewComment,
    onImportFiles,
    onImportFolder,
    onImportUrl,
    canvasId,
    path,
    camera,
    viewport,
  } = c.props;
  const { run, shortcut } = c;
  // A new shape is a tenth of the view wide, around the point that was clicked
  const width = (viewport.width / camera.zoom) * 0.1;
  const height = width * 0.7;
  const box = {
    x: menu.world.x - width / 2,
    y: menu.world.y - height / 2,
    width,
    height,
  };
  return (
    <>
      <Heading>Add</Heading>
      <Flyout label="New">
        <MenuItem
          label="Space"
          shortcut={shortcut("organize.newSpace")}
          onClick={run(() => onNewSpace(menu.world))}
        />
        <MenuItem
          label="Text"
          shortcut={shortcut("tool.text")}
          onClick={run(() => onNewText(menu.world))}
        />
        <MenuItem
          label="Comment"
          shortcut={shortcut("tool.comment")}
          onClick={run(() => onNewComment(menu.world))}
        />
      </Flyout>
      <Flyout label="Shape">
        {SHAPE_TYPES.map((type) => (
          <MenuItem
            key={type}
            label={SHAPE_LABEL[type]}
            onClick={run(
              () =>
                void createShape(
                  canvasId,
                  path[path.length - 1],
                  type,
                  box,
                  camera.zoom,
                ),
            )}
          />
        ))}
      </Flyout>
      <Flyout label="Import from">
        <MenuItem
          label="File(s)…"
          onClick={run(() => onImportFiles({ x: menu.x, y: menu.y }))}
        />
        <MenuItem
          label="Folder…"
          onClick={run(() => onImportFolder({ x: menu.x, y: menu.y }))}
        />
        <MenuItem
          label="URL(s)…"
          onClick={run(() => onImportUrl({ x: menu.x, y: menu.y }))}
        />
      </Flyout>
    </>
  );
}
