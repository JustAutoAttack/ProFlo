import { pinRects } from "@/engine/viewport/pointer/pinDrag";
import { screenToWorld } from "@/engine/camera/camera";
import { centerOf, rotateAbout, uprightAngle } from "@/engine/camera/turn";
import { getCanvasHandle } from "@/stores/canvas/canvasHandles";
import { useLibraryStore } from "@/stores/library/library";
import { turnOf } from "@/stores/canvas/viewTurn";
import type { ViewportController } from "@/engine/viewport/controller";
import type { DragState } from "@/engine/viewport/interactionTypes";

/**
 * Moves the dragged items into the canvas under the pointer, keeping their size and angle on
 * screen. False when the pointer is not over another canvas.
 */
export function dropOnCanvas(c: ViewportController, drag: DragState) {
  if (drag.mode !== "move" || !drag.client) return false;
  const id = document
    .elementFromPoint(drag.client.x, drag.client.y)
    ?.closest<HTMLElement>("[data-canvas-id]")?.dataset.canvasId;
  if (!id || id === c.canvasId) return false;
  const target = getCanvasHandle(id)?.dropTarget(drag.client);
  if (!target) return false;

  const library = useLibraryStore.getState();
  const { camera } = c.navRef.current;
  const from = screenToWorld(camera, drag.screen);
  const scale = camera.zoom / target.zoom;
  const spin = target.upright - uprightAngle(turnOf(c.canvasId));

  const moved = drag.carried
    // A space cannot be dropped inside itself
    .filter((item) => {
      const placement = library.library.placements[Number(item.id)];
      return placement && !target.path.includes(String(placement.object));
    })
    .map((item) => {
      const rect = drag.rects[item.id];
      const center = centerOf(rect);
      const offset = rotateAbout(
        { x: (center.x - from.x) * scale, y: (center.y - from.y) * scale },
        spin,
        { x: 0, y: 0 },
      );
      const width = rect.width * scale;
      const height = rect.height * scale;
      return {
        placement: Number(item.id),
        rotation: (item.rotation ?? 0) + spin,
        rect: {
          x: target.at.x + offset.x - width / 2,
          y: target.at.y + offset.y - height / 2,
          width,
          height,
        },
      };
    });
  if (moved.length === 0) return false;

  const pins = Object.entries(pinRects(drag)).map(([id, pin]) => {
    const offset = rotateAbout(
      { x: (pin.x - from.x) * scale, y: (pin.y - from.y) * scale },
      spin,
      { x: 0, y: 0 },
    );
    return {
      placement: Number(id),
      rect: { ...pin, x: target.at.x + offset.x, y: target.at.y + offset.y },
    };
  });

  void library
    .moveItems(
      [...moved, ...pins].map(({ placement, rect }) => ({
        placement,
        space: Number(target.space),
        rect,
      })),
    )
    .then(() => library.settle(moved))
    .then(() => {
      c.select([]);
      c.setDrag(null);
      c.setCarry(null);
    });
  return true;
}
