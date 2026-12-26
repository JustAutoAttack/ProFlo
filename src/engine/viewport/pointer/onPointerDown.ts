import { pinsFor } from "@/engine/viewport/pointer/pinDrag";
import { useCommentStore } from "@/stores/canvas/comments";
import { localPoint } from "@/engine/viewport/localPoint";
import type { PointerEvent } from "react";
import { screenToWorld } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import {
  hitHandle,
  hitItem,
  frameBounds,
  toItemFrame,
} from "@/engine/geometry/items";
import type { Rect } from "@/domain/canvas/space";
import { idForMouseEvent } from "@/stores/ui/shortcuts";
import { getCanvasTool } from "@/stores/canvas/canvas";
import type { ViewportController } from "@/engine/viewport/controller";
import { fromOverlay } from "./fromOverlay";
import { hitRotateKnob, itemCenter, unturn } from "@/engine/geometry/rotate";
import { uprightAngle } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { eraseAt } from "@/engine/viewport/tools/eraserTool";
import { executeMouseShortcut } from "@/engine/viewport/tools/mouseShortcuts";
import { withGroups } from "@/engine/scene/itemQueries";
import { selectableIds } from "@/stores/library/filter";
import { useAreaStore } from "@/stores/canvas/area";
import { isShapeType, startShape } from "@/engine/viewport/tools/shapeTool";

/** Press: runs mouse shortcuts, starts panning, strokes, erasing, rotate, resize, move or a marquee. */
export function onPointerDown(
  c: ViewportController,
  event: PointerEvent<HTMLDivElement>,
) {
  const {
    store,
    canvasId,
    navRef,
    selectedRef,
    select,
    cancelGlide,
    spaceHeld,
    lastPointer,
    brushRef,
    eraseRef,
    rotateRef,
    dragRef,
    marqueeRef,
    linkRef,
    setMenu,
    setGrabbing,
    setLive,
    setRotPreview,
    setLinking,
    setCarry,
    actions,
  } = c;

  if (fromOverlay(event.target)) return;

  setMenu(null);

  const shortcutId = idForMouseEvent(event.nativeEvent);

  if (shortcutId) {
    event.preventDefault();
    event.stopPropagation();

    if (executeMouseShortcut(c, shortcutId, event)) {
      return;
    }
  }

  if (event.button !== 0) return;

  useAreaStore.getState().clear();

  cancelGlide();
  event.currentTarget.setPointerCapture(event.pointerId);

  if (spaceHeld.current || getCanvasTool(canvasId) === "pan") {
    lastPointer.current = { x: event.clientX, y: event.clientY };
    setGrabbing(true);
    return;
  }

  const bounds = event.currentTarget.getBoundingClientRect();
  const screen = localPoint(c.canvasId, bounds, event);

  const current = navRef.current;
  const world = screenToWorld(current.camera, screen);
  const activeTool = getCanvasTool(canvasId);

  if (activeTool === "brush") {
    brushRef.current = { points: [world] };
    setLive([world]);
    return;
  }

  useCommentStore.getState().close();

  if (isShapeType(activeTool)) {
    startShape(c, activeTool, world);
    return;
  }

  if (activeTool === "comment") {
    // Keeps the browser from taking focus away from the new comment's box
    event.preventDefault();
    const space = validPath(store, current.path).slice(-1)[0];
    useCommentStore.getState().start(c.canvasId, space, world);
    return;
  }

  if (activeTool === "text") {
    void actions.createText(world);
    return;
  }

  if (activeTool === "eraser") {
    eraseRef.current = new Set();
    eraseAt(c, world);
    return;
  }

  const spaceId = validPath(store, current.path).slice(-1)[0];
  const items = currentSpace(store, validPath(store, current.path)).items;
  // Ctrl/Cmd + Alt + drag copies, so there Ctrl/Cmd doesn't mean "add to selection"
  const copying = event.altKey && (event.ctrlKey || event.metaKey);
  const additive =
    !copying && (event.ctrlKey || event.metaKey || event.shiftKey);
  const ids = selectedRef.current;

  // Selected comments are not canvas items, so they don't stop one item being resized
  const drawn = items.filter((item) => ids.includes(item.id));
  const only = drawn.length === 1 ? drawn[0] : undefined;

  if (only && hitRotateKnob(only, world, current.camera.zoom)) {
    const turn = only.rotation ?? 0;

    rotateRef.current = {
      id: only.id,
      center: itemCenter(only),
      degrees: turn,
    };

    setRotPreview({ id: only.id, degrees: turn });
    return;
  }

  const grabbed = only
    ? hitHandle(only.home, unturn(world, only), current.camera.zoom)
    : null;

  if (only && grabbed) {
    dragRef.current = {
      mode: "resize",
      handle: grabbed,
      turn: only.rotation ?? 0,
      start: world,
      origins: { [only.id]: only.home },
      rects: { [only.id]: only.home },
      fromSpace: spaceId,
      space: spaceId,
      carried: [],
      screen,
      suspended: false,
    };
    return;
  }

  const chosen: typeof items = [];

  if (ids.length > 1) {
    const idSet = new Set(ids);

    for (const item of items) {
      if (idSet.has(item.id)) chosen.push(item);
      if (chosen.length === ids.length) break;
    }
  }

  if (chosen.length > 1) {
    const upright = uprightAngle(turnOf(canvasId));
    const box = frameBounds(
      chosen.map((item) => ({
        rect: item.home,
        rotation: item.rotation ?? 0,
      })),
      upright,
    );

    const handle = hitHandle(
      box,
      toItemFrame(world, box, upright),
      current.camera.zoom,
    );

    if (handle) {
      const origins = Object.fromEntries(
        chosen.map((item) => [item.id, item.home]),
      );

      dragRef.current = {
        mode: "resize",
        handle,
        box,
        turn: upright,
        start: world,
        origins,
        rects: origins,
        fromSpace: spaceId,
        space: spaceId,
        carried: [],
        screen,
        suspended: false,
      };
      return;
    }
  }

  const pickable = new Set(selectableIds(items.map((item) => item.id)));
  const hit = hitItem(
    items.filter((item) => pickable.has(item.id)),
    world,
    current.camera.zoom,
  );

  if (hit) {
    let next = ids;

    if (additive) {
      const members = selectableIds(withGroups(items, [hit.id]));
      const memberSet = new Set(members);
      const idSet2 = new Set(ids);

      next = idSet2.has(hit.id)
        ? ids.filter((id) => !memberSet.has(id))
        : [...new Set([...ids, ...members])];

      select(next);

      if (!next.includes(hit.id)) return;
    } else if (!ids.includes(hit.id)) {
      next = selectableIds(withGroups(items, [hit.id]));
      select(next);
    }

    const nextSet = new Set(next);
    const origins: Record<string, Rect> = {};
    const carried: typeof items = [];

    for (const item of items) {
      if (!nextSet.has(item.id)) continue;

      origins[item.id] = item.home;
      carried.push(item);
    }

    dragRef.current = {
      mode: "move",
      start: world,
      origins,
      rects: origins,
      fromSpace: spaceId,
      space: spaceId,
      carried,
      pins:
        carried.length > 0
          ? pinsFor(next, carried[0].id, carried[0].home)
          : undefined,
      screen,
      suspended: false,
    };

    if (event.altKey && !additive) {
      linkRef.current = copying ? "copy" : "link";
      setLinking(true);
      setCarry({ items: carried, from: spaceId });
    }

    return;
  }

  if (!additive) select([]);
  marqueeRef.current = { start: screen, base: additive ? ids : [] };
}
