import { unturnVector } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { localPoint } from "@/engine/viewport/localPoint";
import type { PointerEvent } from "react";
import { flushSync } from "react-dom";
import { pan, screenToWorld } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import {
  overlaps,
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
import { withGroups } from "@/engine/scene/itemQueries";
import {
  applyDraggedRects,
  rotationsOf,
} from "@/engine/scene/objects/draggedElements";

type PendingMarquee = {
  box: Rect;
  items: SpaceItem[];
  base: string[];
  worldBox: Rect;
  select: (ids: string[]) => void;
  setMarquee: (rect: Rect | null) => void;
};

type PendingDrag = {
  controller: ViewportController;
  screen: { x: number; y: number };
  shiftKey: boolean;
};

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

  const hits: string[] = [];

  for (const item of pending.items) {
    if (overlaps(item.home, pending.worldBox)) {
      hits.push(item.id);
    }
  }

  pending.select(withGroups(pending.items, [...pending.base, ...hits]));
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
    rects = scaleGroup(
      dragging.origins,
      dragging.box,
      dragging.handle ?? "se",
      { x: dx, y: dy },
      snapStep,
      MIN_GROUP_PX / current.camera.zoom,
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
  cursor.space = Number(validPath(store, current.path).slice(-1)[0]);
  cursor.world = screenToWorld(current.camera, screen);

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
    const box = rectFromPoints(selecting.start, screen);

    const worldBox = rectFromPoints(
      screenToWorld(current.camera, {
        x: box.x,
        y: box.y,
      }),
      screenToWorld(current.camera, {
        x: box.x + box.width,
        y: box.y + box.height,
      }),
    );

    const items = currentSpace(store, validPath(store, current.path)).items;

    scheduleMarqueeSelection({
      box,
      items,
      base: selecting.base,
      worldBox,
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

  commit({
    ...current,
    camera: pan(current.camera, move.x, move.y),
  });
}
