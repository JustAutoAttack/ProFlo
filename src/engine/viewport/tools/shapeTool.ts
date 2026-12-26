import { create } from "zustand";
import {
  SHAPE_LABEL,
  SHAPE_TYPES,
  shapeData,
  type ShapeData,
  type ShapeType,
} from "@/domain/canvas/shapes";
import type { Rect } from "@/domain/canvas/space";
import type { Point } from "@/engine/camera/camera";
import { validPath } from "@/engine/camera/nav";
import { rotateAbout, uprightAngle } from "@/engine/camera/turn";
import type { ViewportController } from "@/engine/viewport/controller";
import { setCanvasTool } from "@/stores/canvas/canvas";
import { useSelectionStore } from "@/stores/canvas/selection";
import { turnOf } from "@/stores/canvas/viewTurn";
import { useLibraryStore } from "@/stores/library/library";

/** Screen pixels a press has to travel before it is a drag and not a click. */
const DRAG_PX = 4;
/** The size of a shape made with a click, in screen pixels. */
const CLICK_PX = 100;
/** How tall a line's box is, in screen pixels, so it can be grabbed. */
const LINE_PX = 16;
const STROKE_PX = 2;
const INK = "#111827";

export function isShapeType(tool: string): tool is ShapeType {
  return (SHAPE_TYPES as readonly string[]).includes(tool);
}

const isLine = (type: ShapeType) => type === "line" || type === "arrow";

type Draft = {
  canvasId: string;
  type: ShapeType;
  start: Point;
  rect: Rect;
  rotation: number;
  zoom: number;
  dragged: boolean;
};

export const useShapeDraft = create<{ draft: Draft | null }>()(() => ({
  draft: null,
}));

/** A line from one point to another, as a flat box turned about its middle. */
function lineBox(a: Point, b: Point, zoom: number) {
  const length = Math.max(Math.hypot(b.x - a.x, b.y - a.y), 1 / zoom);
  const height = Math.min(LINE_PX / zoom, length / 2);
  return {
    rect: {
      x: (a.x + b.x) / 2 - length / 2,
      y: (a.y + b.y) / 2 - height / 2,
      width: length,
      height,
    },
    rotation: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
}

export async function createShape(
  canvasId: string,
  space: string,
  type: ShapeType,
  box: Rect,
  zoom: number,
  rotation = uprightAngle(turnOf(canvasId)),
) {
  const library = useLibraryStore.getState();
  const placement = await library.createContent(
    space,
    "shape",
    SHAPE_LABEL[type],
    shapeData(type, box.width, box.height, INK, STROKE_PX / zoom),
    box,
  );
  if (placement === null) return;
  if (rotation) {
    await useLibraryStore
      .getState()
      .settle([{ placement, rect: box, rotation }]);
  }
  useSelectionStore.getState().setSelected([String(placement)]);
}

/** Fills a dragged-out box with a shape. A line runs along the box's longer side. */
export function createShapeInArea(
  canvasId: string,
  space: string,
  type: ShapeType,
  rect: Rect,
  degrees: number,
  zoom: number,
) {
  if (!isLine(type)) {
    void createShape(canvasId, space, type, rect, zoom, degrees);
    return;
  }
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const wide = rect.width >= rect.height;
  const half = (wide ? rect.width : rect.height) / 2;
  const height = Math.min(LINE_PX / zoom, half);
  const box = {
    x: cx - half,
    y: cy - height / 2,
    width: half * 2,
    height,
  };
  void createShape(
    canvasId,
    space,
    type,
    box,
    zoom,
    degrees + (wide ? 0 : 90),
  );
}

export function startShape(
  c: ViewportController,
  type: ShapeType,
  world: Point,
) {
  const zoom = c.navRef.current.camera.zoom;
  useShapeDraft.setState({
    draft: {
      canvasId: c.canvasId,
      type,
      start: world,
      rect: { x: world.x, y: world.y, width: 0, height: 0 },
      rotation: 0,
      zoom,
      dragged: false,
    },
  });
}

/** Shift keeps it square (or a line on 45 degree steps). Alt draws from the middle. */
export function moveShape(
  draft: Draft,
  world: Point,
  shift: boolean,
  alt: boolean,
) {
  const { start, type, zoom, canvasId } = draft;
  const dragged =
    draft.dragged ||
    Math.hypot(world.x - start.x, world.y - start.y) * zoom >= DRAG_PX;
  if (!dragged) return;

  if (isLine(type)) {
    let end = world;
    if (shift) {
      const length = Math.hypot(world.x - start.x, world.y - start.y);
      const step = Math.PI / 4;
      const angle =
        Math.round(Math.atan2(world.y - start.y, world.x - start.x) / step) *
        step;
      end = {
        x: start.x + Math.cos(angle) * length,
        y: start.y + Math.sin(angle) * length,
      };
    }
    const from = alt
      ? { x: start.x * 2 - end.x, y: start.y * 2 - end.y }
      : start;
    useShapeDraft.setState({
      draft: { ...draft, ...lineBox(from, end, zoom), dragged },
    });
    return;
  }

  // Measured square to the screen, whatever the view's turn
  const degrees = uprightAngle(turnOf(canvasId));
  const end = rotateAbout(world, -degrees, start);
  let dx = end.x - start.x;
  let dy = end.y - start.y;
  if (shift) {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * side;
    dy = Math.sign(dy || 1) * side;
  }
  const width = Math.abs(dx) * (alt ? 2 : 1);
  const height = Math.abs(dy) * (alt ? 2 : 1);
  const middle = rotateAbout(
    alt ? start : { x: start.x + dx / 2, y: start.y + dy / 2 },
    degrees,
    start,
  );
  useShapeDraft.setState({
    draft: {
      ...draft,
      rect: {
        x: middle.x - width / 2,
        y: middle.y - height / 2,
        width: Math.max(width, 1 / zoom),
        height: Math.max(height, 1 / zoom),
      },
      rotation: degrees,
      dragged,
    },
  });
}

export function endShape(c: ViewportController) {
  const { draft } = useShapeDraft.getState();
  if (!draft || draft.canvasId !== c.canvasId) return false;
  useShapeDraft.setState({ draft: null });
  const space = validPath(c.store, c.navRef.current.path).slice(-1)[0];
  const { type, start, zoom } = draft;
  let { rect, rotation } = draft;
  if (!draft.dragged) {
    const size = CLICK_PX / zoom;
    if (isLine(type)) {
      ({ rect } = lineBox(start, { x: start.x + size, y: start.y }, zoom));
    } else {
      rect = {
        x: start.x - size / 2,
        y: start.y - size / 2,
        width: size,
        height: size,
      };
    }
    rotation = uprightAngle(turnOf(c.canvasId));
  }
  void createShape(c.canvasId, space, type, rect, zoom, rotation);
  setCanvasTool(c.canvasId, "select");
  return true;
}

/** What the draft looks like while it is being dragged out. */
export function draftData(draft: Draft): ShapeData {
  return JSON.parse(
    shapeData(
      draft.type,
      Math.max(draft.rect.width, 1),
      Math.max(draft.rect.height, 1),
      INK,
      STROKE_PX / draft.zoom,
    ),
  ) as ShapeData;
}
