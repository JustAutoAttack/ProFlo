import { MenuItem } from "@/components/MenuItem";
import { Flyout } from "../Flyout";
import { Heading } from "../Heading";
import type { MenuContext } from "../menuModel";

export function AddSection({ c }: { c: MenuContext }) {
  const {
    menu,
    onNewSpace,
    onNewText,
    onImportFiles,
    onImportFolder,
    onImportUrl,
  } = c.props;
  const { run, shortcut } = c;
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
      </Flyout>
      <Flyout label="Import images from">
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
