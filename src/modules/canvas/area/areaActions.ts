import {
  SHAPE_LABEL,
  shapeData,
  type ShapeType,
} from "@/domain/canvas/shapes";
import type { Rect } from "@/domain/canvas/space";
import type { Point } from "@/engine/camera/camera";
import { settleNew } from "@/engine/viewport/settleNew";
import { useBrushStore } from "@/stores/canvas/brush";
import type { Area } from "@/stores/canvas/area";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useLibraryStore } from "@/stores/library/library";

/** True if a point in the space falls inside the selection box, turned or not. */
export function inArea(area: Area, point: Point): boolean {
  const { x, y, width, height } = area.rect;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const a = (-area.degrees * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  return (
    Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= width / 2 &&
    Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= height / 2
  );
}

/** Makes a shape that fills `box`, drawn with the brush's color and thickness. */
export async function createShape(
  canvasId: string,
  space: string,
  type: ShapeType,
  box: Rect,
  zoom: number,
) {
  const brush = useBrushStore.getState();
  const placement = await useLibraryStore
    .getState()
    .createContent(
      space,
      "shape",
      SHAPE_LABEL[type],
      shapeData(type, box.width, box.height, brush.color, brush.size / zoom),
      box,
    );
  if (placement === null) return;
  await settleNew(canvasId, [placement], {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  });
  useSelectionStore.getState().setSelected([String(placement)]);
}
