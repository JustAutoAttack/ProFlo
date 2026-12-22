import type { PointerEvent } from "react";
import { pan, screenToWorld } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import {
  hitItem,
  overlaps,
  rectFromPoints,
  resizeRect,
  scaleGroup,
} from "@/engine/geometry/items";
import type { Rect } from "@/domain/canvas/space";
import { cursor } from "@/stores/canvas/cursor";
import { useStepStore } from "@/stores/canvas/steps";
import type { ViewportController } from "@/engine/viewport/controller";
import { HOVER_ENTER_MS } from "@/engine/viewport/constants";
import { eraseAt } from "@/engine/viewport/tools/eraserTool";
import { MIN_ITEM, ROTATE_SNAP } from "@/engine/geometry/constants";
import { withGroups } from "@/engine/scene/itemQueries";

/** Move: extends a stroke, erases, rotates, drags or resizes, grows the marquee, or pans. */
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
    hoverRef,
    lastPointer,
    commit,
    select,
    setLive,
    setRotPreview,
    setDrag,
    setMarquee,
    setHoverId,
    carryInto,
  } = c;

  const current = navRef.current;
  const bounds = event.currentTarget.getBoundingClientRect();
  const screen = {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  };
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
    const world = screenToWorld(current.camera, screen);
    const dx = world.x - dragging.start.x;
    const dy = world.y - dragging.start.y;
    // A turned item is resized in its own frame, so the opposite edge stays put.
    // Free by default; Shift keeps the proportions.
    let turn = 0;
    if (dragging.mode === "resize") {
      const resized = currentSpace(
        store,
        validPath(store, current.path),
      ).items.find((item) => item.id in dragging.origins);
      turn = resized?.rotation ?? 0;
    }
    let rects: Record<string, Rect> = {};
    for (const [id, origin] of Object.entries(dragging.origins)) {
      if (dragging.mode === "move") {
        rects[id] = { ...origin, x: origin.x + dx, y: origin.y + dy };
      } else {
        rects[id] = resizeRect(
          origin,
          dragging.handle ?? "se",
          { x: dx, y: dy },
          turn,
          event.shiftKey,
          useStepStore.getState().snapScale ? useStepStore.getState().scale : 0,
          MIN_ITEM,
        );
      }
    }
    if (dragging.box) {
      const steps = useStepStore.getState();
      rects = scaleGroup(
        dragging.origins,
        dragging.box,
        dragging.handle ?? "se",
        { x: dx, y: dy },
        steps.snapScale ? steps.scale : 0,
        MIN_ITEM,
      );
    }
    dragging.rects = rects;
    setDrag(rects);

    if (dragging.mode === "move") {
      // Hovering a space that is not being dragged opens it after a moment
      const items = currentSpace(store, validPath(store, current.path)).items;
      const over = hitItem(
        items.filter((item) => !(item.id in dragging.origins)),
        world,
      );
      const target = over && over.kind === "space" ? over : null;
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
    return;
  }

  const selecting = marqueeRef.current;
  if (selecting) {
    const box = rectFromPoints(selecting.start, screen);
    setMarquee(box);
    const worldBox = rectFromPoints(
      screenToWorld(current.camera, { x: box.x, y: box.y }),
      screenToWorld(current.camera, {
        x: box.x + box.width,
        y: box.y + box.height,
      }),
    );
    const items = currentSpace(store, validPath(store, current.path)).items;
    const hits = items
      .filter((item) => overlaps(item.home, worldBox))
      .map((item) => item.id);
    select(withGroups(items, [...new Set([...selecting.base, ...hits])]));
    return;
  }

  const lastPan = lastPointer.current;
  if (!lastPan) return;
  const dx = event.clientX - lastPan.x;
  const dy = event.clientY - lastPan.y;
  lastPointer.current = { x: event.clientX, y: event.clientY };
  commit({ ...current, camera: pan(current.camera, dx, dy) });
}
