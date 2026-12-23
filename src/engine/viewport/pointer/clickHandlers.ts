import type { MouseEvent } from "react";
import { screenToWorld } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import { hitItem } from "@/engine/geometry/items";
import { isLinkPlacement } from "@/domain/library/library";
import type { ViewportController } from "@/engine/viewport/controller";
import { fromOverlay } from "./fromOverlay";
import { withGroups } from "@/engine/scene/itemQueries";

/** Double-click: edits a text object, or enters a space. */
export function onDoubleClick(
  c: ViewportController,
  event: MouseEvent<HTMLDivElement>,
) {
  const { store, navRef, transitioningRef, dragRef, library, zoom, actions } =
    c;
  if (fromOverlay(event.target)) return;
  if (transitioningRef.current || dragRef.current) return;

  const bounds = event.currentTarget.getBoundingClientRect();
  const current = navRef.current;

  const world = screenToWorld(current.camera, {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  });

  const hit = hitItem(
    currentSpace(store, validPath(store, current.path)).items,
    world,
    current.camera.zoom,
  );

  if (!hit) return;

  if (hit.kind === "text" && !isLinkPlacement(library, Number(hit.id))) {
    actions.startTextEdit(hit.id, false);
  } else if (hit.kind === "space") {
    zoom.enterSpace(hit);
  }
}

/** Right-click: selects what is under the pointer and opens the context menu. */
export function onContextMenu(
  c: ViewportController,
  event: MouseEvent<HTMLDivElement>,
) {
  const { store, navRef, selectedRef, select, cancelGlide, setMenu } = c;
  event.preventDefault();
  if (fromOverlay(event.target)) return;
  cancelGlide();
  const bounds = event.currentTarget.getBoundingClientRect();
  const screen = {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  };
  const current = navRef.current;
  const world = screenToWorld(current.camera, screen);
  const items = currentSpace(store, validPath(store, current.path)).items;
  const target = hitItem(items, world, current.camera.zoom);
  if (target && !selectedRef.current.includes(target.id)) {
    select(withGroups(items, [target.id]));
  }
  setMenu({ x: screen.x, y: screen.y, world, target });
}
