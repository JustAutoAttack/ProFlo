import { previewPins } from "@/engine/viewport/pointer/pinDrag";
import { updateDropGhost } from "./dropGhost";
import {
  centerOf,
  orbit,
  rotateAbout,
  turnPoint,
  unturnVector,
  uprightAngle,
} from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { localPoint } from "@/engine/viewport/localPoint";
import type { PointerEvent } from "react";
import { flushSync } from "react-dom";
import { pan, screenToWorld } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import {
  rotatedOverlap,
  rectFromPoints,
  resizeRect,
  scaleGroup,
} from "@/engine/geometry/items";
import type { Rect, SpaceItem } from "@/domain/canvas/space";
import { cursor } from "@/stores/canvas/cursor";
import { useStepStore } from "@/stores/canvas/steps";
import type { ViewportController } from "@/engine/viewport/controller";
import { HOVER_ENTER_MS } from "@/engine/viewport/constants";
import { eraseAt } from "@/engine/viewport/tools/eraserTool";
import {
  MIN_GROUP_PX,
  MIN_ITEM,
  ROTATE_SNAP,
} from "@/engine/geometry/constants";
import { commentHits } from "@/engine/viewport/pointer/commentHits";
import { withGroups } from "@/engine/scene/itemQueries";
import { selectableIds } from "@/stores/library/filter";
import { useAreaStore } from "@/stores/canvas/area";
import { moveShape, useShapeDraft } from "@/engine/viewport/tools/shapeTool";
import {
  applyDraggedRects,
  rotationsOf,
} from "@/engine/scene/objects/draggedElements";

type PendingMarquee = {
  box: Rect;
  items: SpaceItem[];
  base: string[];
  /** Comment pins under the box. They are not canvas items, so they are found apart. */
  pins: string[];
  /** The marquee in world units, turned by `degrees` about its middle. */
  worldBox: Rect;
  degrees: number;
  canvasId: string;
  space: string;
  select: (ids: string[]) => void;
  setMarquee: (rect: Rect | null) => void;
};

type PendingDrag = {
  controller: ViewportController;
  screen: { x: number; y: number };
  shiftKey: boolean;
};

let panFrame = 0;
let marqueeFrame = 0;
let pendingMarquee: PendingMarquee | null = null;

let dragFrame = 0;
let pendingDrag: PendingDrag | null = null;

export function flushMarqueeSelection() {
  if (marqueeFrame) {
    cancelAnimationFrame(marqueeFrame);
    marqueeFrame = 0;
  }

  const pending = pendingMarquee;
  pendingMarquee = null;
  if (!pending) return;

  pending.setMarquee(pending.box);
  // The box stays behind after release, for making things its size
  useAreaStore.getState().set({
    canvasId: pending.canvasId,
    space: pending.space,
    rect: pending.worldBox,
    degrees: pending.degrees,
  });

  const hits: string[] = [];

  for (const item of pending.items) {
    if (
      rotatedOverlap(
        item.home,
        item.rotation ?? 0,
        pending.worldBox,
        pending.degrees,
      )
    ) {
      hits.push(item.id);
    }
  }

  // Grouping only knows canvas items, so comments are added after it
  const drawn = new Set(pending.items.map((item) => item.id));
  const comments = [
    ...pending.base.filter((id) => !drawn.has(id)),
    ...selectableIds(pending.pins),
  ];
  pending.select([
    ...new Set([
      ...withGroups(pending.items, pending.base),
      ...selectableIds(withGroups(pending.items, hits)),
      ...comments,
    ]),
  ]);
}

function scheduleMarqueeSelection(pending: PendingMarquee) {
  pendingMarquee = pending;

  if (marqueeFrame) return;

  marqueeFrame = requestAnimationFrame(flushMarqueeSelection);
}

function updateDragFrame(
  c: ViewportController,
  screen: { x: number; y: number },
  shiftKey: boolean,
) {
  const { store, navRef, dragRef, hoverRef, setDrag, setHoverId, carryInto } =
    c;

  const dragging = dragRef.current;
  if (!dragging || dragging.suspended) return;

  const current = navRef.current;
  const world = screenToWorld(current.camera, screen);

  const dx = world.x - dragging.start.x;
  const dy = world.y - dragging.start.y;

  const stepState = useStepStore.getState();
  // Shift snaps a resize, as it does a rotation
  const snapStep = stepState.snapScale || shiftKey ? stepState.scale : 0;

  let rects: Record<string, Rect>;

  if (dragging.box) {
    // Scale in the frame the box is drawn in, then turn the result back
    const turn = dragging.turn ?? 0;
    const about = centerOf(dragging.box);
    const each = (all: Record<string, Rect>, degrees: number) =>
      Object.fromEntries(
        Object.entries(all).map(([id, r]) => [id, orbit(r, degrees, about)]),
      );
    rects = each(
      scaleGroup(
        each(dragging.origins, -turn),
        dragging.box,
        dragging.handle ?? "se",
        rotateAbout({ x: dx, y: dy }, -turn, { x: 0, y: 0 }),
        snapStep,
        MIN_GROUP_PX / current.camera.zoom,
      ),
      turn,
    );
  } else if (dragging.mode === "move") {
    rects = {};

    for (const id in dragging.origins) {
      const origin = dragging.origins[id];

      rects[id] = {
        x: origin.x + dx,
        y: origin.y + dy,
        width: origin.width,
        height: origin.height,
      };
    }
  } else {
    const turn = dragging.turn ?? 0;
    const handle = dragging.handle ?? "se";
    const delta = { x: dx, y: dy };

    rects = {};

    for (const id in dragging.origins) {
      rects[id] = resizeRect(
        dragging.origins[id],
        handle,
        delta,
        turn,
        shiftKey,
        snapStep,
        MIN_ITEM,
      );
    }
  }

  dragging.rects = rects;
  previewPins(dragging, Boolean(c.linkRef.current));

  // A plain move is drawn with direct DOM updates only. Resizing, linking and
  // carrying need React, committed within this same frame so that objects,
  // outlines and handles never trail each other.
  const needsReactPreview =
    dragging.mode !== "move" ||
    dragging.space !== dragging.fromSpace ||
    c.linkRef.current;

  if (needsReactPreview) {
    flushSync(() => setDrag(rects));
  } else {
    applyDraggedRects(rects, rotationsOf(dragging.carried));
  }

  if (dragging.mode !== "move") return;

  // Over another canvas, spaces hidden beyond this one's edge must not open
  if (updateDropGhost(c, dragging)) {
    window.clearTimeout(hoverRef.current.timer);
    hoverRef.current = { id: null, timer: 0 };
    setHoverId(null);
    return;
  }

  const items = currentSpace(store, validPath(store, current.path)).items;
  let target: (typeof items)[number] | null = null;

  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];

    if (item.id in dragging.origins || item.kind !== "space") {
      continue;
    }

    const r = item.home;

    if (
      world.x >= r.x &&
      world.x <= r.x + r.width &&
      world.y >= r.y &&
      world.y <= r.y + r.height
    ) {
      target = item;
      break;
    }
  }

  const id = target?.id ?? null;

  if (hoverRef.current.id !== id) {
    window.clearTimeout(hoverRef.current.timer);
    setHoverId(id);

    hoverRef.current = {
      id,
      timer: target
        ? window.setTimeout(() => carryInto(target), HOVER_ENTER_MS)
        : 0,
    };
  }
}

function flushPendingDragFrame() {
  if (dragFrame) {
    cancelAnimationFrame(dragFrame);
    dragFrame = 0;
  }

  const pending = pendingDrag;
  pendingDrag = null;

  if (!pending) return;

  updateDragFrame(pending.controller, pending.screen, pending.shiftKey);
}

function scheduleDragFrame(pending: PendingDrag) {
  pendingDrag = pending;

  if (dragFrame) return;

  dragFrame = requestAnimationFrame(() => {
    dragFrame = 0;

    const latest = pendingDrag;
    pendingDrag = null;

    if (!latest) return;

    updateDragFrame(latest.controller, latest.screen, latest.shiftKey);
  });
}

export function flushPendingDragUpdate() {
  flushPendingDragFrame();
}

export function onPointerMove(
  c: ViewportController,
  event: PointerEvent<HTMLDivElement>,
) {
  const {
    store,
    navRef,
    brushRef,
    eraseRef,
    rotateRef,
    dragRef,
    marqueeRef,
    lastPointer,
    commit,
    select,
    setLive,
    setRotPreview,
    setMarquee,
  } = c;

  const current = navRef.current;
  const bounds = event.currentTarget.getBoundingClientRect();

  const screen = localPoint(c.canvasId, bounds, event);

  cursor.canvas = c.canvasId;
  cursor.space = validPath(store, current.path).slice(-1)[0];
  cursor.world = screenToWorld(current.camera, screen);

  const { draft } = useShapeDraft.getState();

  if (draft?.canvasId === c.canvasId) {
    moveShape(draft, cursor.world, event.shiftKey, event.altKey);
    return;
  }

  const stroke = brushRef.current;

  if (stroke) {
    const at = screenToWorld(current.camera, screen);
    const last = stroke.points[stroke.points.length - 1];

    if (Math.hypot(at.x - last.x, at.y - last.y) * current.camera.zoom >= 1.5) {
      stroke.points.push(at);
      setLive([...stroke.points]);
    }

    return;
  }

  if (eraseRef.current) {
    eraseAt(c, screenToWorld(current.camera, screen));
    return;
  }

  const turning = rotateRef.current;

  if (turning) {
    const at = screenToWorld(current.camera, screen);

    let degrees =
      (Math.atan2(at.y - turning.center.y, at.x - turning.center.x) * 180) /
        Math.PI +
      90;

    const steps = useStepStore.getState();

    if (steps.snapRotate || event.shiftKey) {
      const grid = steps.rotate || ROTATE_SNAP;
      degrees = Math.round(degrees / grid) * grid;
    }

    degrees = ((degrees % 360) + 360) % 360;

    turning.degrees = degrees;
    setRotPreview({ id: turning.id, degrees });

    return;
  }

  const dragging = dragRef.current;

  if (dragging) {
    dragging.screen = screen;
    dragging.client = { x: event.clientX, y: event.clientY };

    if (dragging.suspended) return;

    scheduleDragFrame({
      controller: c,
      screen,
      shiftKey: event.shiftKey,
    });

    return;
  }

  const selecting = marqueeRef.current;

  if (selecting) {
    // The box is square to the screen, whatever the view's turn
    const turn = turnOf(c.canvasId);
    const box = rectFromPoints(
      turnPoint(turn, bounds, selecting.start),
      turnPoint(turn, bounds, screen),
    );

    const from = screenToWorld(current.camera, selecting.start);
    const to = screenToWorld(current.camera, screen);
    const degrees = uprightAngle(turn);
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const corner = rotateAbout(from, -degrees, middle);
    const opposite = rotateAbout(to, -degrees, middle);
    const worldBox = rectFromPoints(corner, opposite);

    const items = currentSpace(store, validPath(store, current.path)).items;

    scheduleMarqueeSelection({
      box,
      items,
      base: selecting.base,
      pins: commentHits(cursor.space, box, current.camera, turn, bounds),
      worldBox,
      degrees,
      canvasId: c.canvasId,
      space: validPath(store, current.path).slice(-1)[0],
      select,
      setMarquee,
    });

    return;
  }

  const lastPan = lastPointer.current;
  if (!lastPan) return;

  const dx = event.clientX - lastPan.x;
  const dy = event.clientY - lastPan.y;

  const move = unturnVector(turnOf(c.canvasId), dx, dy);

  lastPointer.current = {
    x: event.clientX,
    y: event.clientY,
  };

  // Mice report faster than the screen draws: move now, render once per frame
  navRef.current = {
    ...current,
    camera: pan(current.camera, move.x, move.y),
  };
  panFrame ||= requestAnimationFrame(() => {
    panFrame = 0;
    commit(navRef.current);
  });
}
