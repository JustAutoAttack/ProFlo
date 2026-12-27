import { previewPins } from "@/engine/viewport/pointer/pinDrag";
import { useCallback } from "react";
import { screenToWorld } from "@/engine/camera/camera";
import { coverRect, rebaseIn } from "@/engine/camera/rebase";
import { realAffine } from "@/engine/camera/unfold";
import type { ChildSpaceItem, Rect } from "@/domain/canvas/space";
import type { ViewportBase } from "@/engine/viewport/baseTypes";

/** Glide into the hovered space, then carry the dragged items in with the pointer. */
export function useCarryInto(base: ViewportBase) {
  const {
    store,
    navRef,
    sizeRef,
    dragRef,
    hoverRef,
    setHoverId,
    setDrag,
    setCarry,
    commit,
    startGlide,
  } = base;

  return useCallback(
    (item: ChildSpaceItem) => {
      const dragging = dragRef.current;
      if (!dragging || dragging.mode !== "move") return;
      hoverRef.current = { id: null, timer: 0 };
      setHoverId(null);
      dragging.suspended = true;
      // Tell React where the items are, so releasing during the glide resets them
      setDrag(dragging.rects);

      // The items keep their place and size on screen through the glide
      const before = navRef.current.camera;
      const screens: Record<string, Rect> = {};
      for (const [id, r] of Object.entries(dragging.rects)) {
        screens[id] = {
          x: before.x + r.x * before.zoom,
          y: before.y + r.y * before.zoom,
          width: r.width * before.zoom,
          height: r.height * before.zoom,
        };
      }

      const child = store.spaces[item.spaceId];
      startGlide(
        before,
        coverRect(item.home, sizeRef.current),
        () => {
          const current = navRef.current;
          const camera = rebaseIn(
            current.camera,
            realAffine(child, item.home, sizeRef.current),
          );
          commit({ path: [...current.path, item.spaceId], camera });
          if (dragRef.current !== dragging) return; // released during the glide

          const rects: Record<string, Rect> = {};
          for (const [id, s] of Object.entries(screens)) {
            rects[id] = {
              x: (s.x - camera.x) / camera.zoom,
              y: (s.y - camera.y) / camera.zoom,
              width: s.width / camera.zoom,
              height: s.height / camera.zoom,
            };
          }
          dragging.origins = rects;
          dragging.rects = rects;
          previewPins(dragging, false);
          dragging.start = screenToWorld(camera, dragging.screen);
          dragging.space = item.spaceId;
          dragging.suspended = false;
          setDrag(rects);
          setCarry({ items: dragging.carried, from: dragging.fromSpace });
        },
        true,
      );
    },
    [
      commit,
      startGlide,
      store,
      navRef,
      sizeRef,
      dragRef,
      hoverRef,
      setHoverId,
      setDrag,
      setCarry,
    ],
  );
}
