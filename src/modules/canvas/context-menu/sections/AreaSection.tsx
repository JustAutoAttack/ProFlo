import { MenuItem } from "@/components/MenuItem";
import { SHAPE_LABEL, SHAPE_TYPES } from "@/domain/canvas/shapes";
import { rotatedOverlap } from "@/engine/geometry/items";
import { useDefaultColors } from "@/engine/scene/defaultColors";
import type { Area } from "@/stores/canvas/area";
import { createShape } from "@/engine/viewport/tools/shapeTool";
import { copyAsImage } from "../../area/copyAsImage";
import { Flyout } from "../Flyout";
import { Heading } from "../Heading";
import type { MenuContext } from "../menuModel";

/** What can be done with a selection box that was dragged out. */
export function AreaSection({ c, area }: { c: MenuContext; area: Area }) {
  const { canvasId, store, path, camera, onNewSpace, onNewText } = c.props;
  const { run } = c;
  const colors = useDefaultColors();
  const space = store.spaces[path[path.length - 1]];
  const { rect, degrees } = area;
  const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };

  return (
    <>
      <Heading>Selected area</Heading>
      <Flyout label="New in this area">
        <MenuItem
          label="Space"
          onClick={run(() => onNewSpace(center, rect))}
        />
        <MenuItem label="Text" onClick={run(() => onNewText(center, rect))} />
        {SHAPE_TYPES.map((type) => (
          <MenuItem
            key={type}
            label={SHAPE_LABEL[type]}
            onClick={run(
              () =>
                void createShape(canvasId, space.id, type, rect, camera.zoom),
            )}
          />
        ))}
      </Flyout>
      <MenuItem
        label="Copy area as image"
        onClick={run(
          () =>
            void copyAsImage({
              store,
              space,
              items: space.items.filter((item) =>
                rotatedOverlap(item.home, item.rotation ?? 0, rect, degrees),
              ),
              rect,
              degrees,
              zoom: camera.zoom,
              colors,
            }),
        )}
      />
    </>
  );
}
