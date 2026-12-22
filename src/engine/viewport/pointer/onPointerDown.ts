import type { PointerEvent } from "react";
import { screenToWorld } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import {
  hitCorner,
  hitHandle,
  hitItem,
  selectionBounds,
} from "@/engine/geometry/items";
import type { Rect } from "@/domain/canvas/space";
// VIOLATION: engine imports features. Move the shortcuts store to stores/.
import { idForMouseEvent } from "@/stores/ui/shortcuts";
import { getCanvasTool } from "@/stores/canvas/canvas";
import type { ViewportController } from "@/engine/viewport/controller";
import { fromOverlay } from "./fromOverlay";
import { hitRotateKnob, itemCenter, unturn } from "@/engine/geometry/rotate";
import { eraseAt } from "@/engine/viewport/tools/eraserTool";
import { executeMouseShortcut } from "@/engine/viewport/tools/mouseShortcuts";
import { withGroups } from "@/engine/scene/itemQueries";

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

  cancelGlide();
  event.currentTarget.setPointerCapture(event.pointerId);

  // Left button while Space is held, or with the Pan tool, pans
  if (spaceHeld.current || getCanvasTool(canvasId) === "pan") {
    lastPointer.current = { x: event.clientX, y: event.clientY };
    setGrabbing(true);
    return;
  }

  const bounds = event.currentTarget.getBoundingClientRect();
  const screen = {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  };
  const current = navRef.current;
  const world = screenToWorld(current.camera, screen);
  const activeTool = getCanvasTool(canvasId);
  if (activeTool === "brush") {
    const first = world;
    brushRef.current = { points: [first] };
    setLive([first]);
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
  const additive = event.ctrlKey || event.metaKey || event.shiftKey;
  const ids = selectedRef.current;

  const only =
    ids.length === 1 ? items.find((item) => item.id === ids[0]) : undefined;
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

  const chosen = items.filter((item) => ids.includes(item.id));
  if (chosen.length > 1) {
    const box = selectionBounds(
      chosen.map((item) => ({
        rect: item.home,
        rotation: item.rotation ?? 0,
      })),
    );
    const corner = hitCorner(box, world, current.camera.zoom);
    if (corner) {
      const origins = Object.fromEntries(
        chosen.map((item) => [item.id, item.home]),
      );
      dragRef.current = {
        mode: "resize",
        handle: corner,
        box,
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

  const hit = hitItem(items, world);
  if (hit) {
    let next = ids;
    if (additive) {
      const members = withGroups(items, [hit.id]);
      next = ids.includes(hit.id)
        ? ids.filter((id) => !members.includes(id))
        : [...new Set([...ids, ...members])];
      select(next);
      if (!next.includes(hit.id)) return;
    } else if (!ids.includes(hit.id)) {
      next = withGroups(items, [hit.id]);
      select(next);
    }
    const origins: Record<string, Rect> = {};
    for (const item of items) {
      if (next.includes(item.id)) origins[item.id] = item.home;
    }
    dragRef.current = {
      mode: "move",
      start: world,
      origins,
      rects: origins,
      fromSpace: spaceId,
      space: spaceId,
      carried: items.filter((item) => next.includes(item.id)),
      screen,
      suspended: false,
    };
    if (event.altKey && !additive) {
      linkRef.current = true;
      setLinking(true);
      setCarry({
        items: items.filter((item) => next.includes(item.id)),
        from: spaceId,
      });
    }
    return;
  }

  if (!additive) select([]);
  marqueeRef.current = { start: screen, base: additive ? ids : [] };
}
