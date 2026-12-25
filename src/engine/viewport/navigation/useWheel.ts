import { useEffect } from "react";
import { unturnVector } from "@/engine/camera/turn";
import { localPoint } from "@/engine/viewport/localPoint";
import { usePanHeldStore } from "@/stores/canvas/panHeld";
import { turnOf } from "@/stores/canvas/viewTurn";
import { pan, type Point } from "@/engine/camera/camera";
import type { ViewportBase } from "@/engine/viewport/baseTypes";
import { ZOOM_STEP } from "@/engine/viewport/constants";
import { fromOverlay } from "@/engine/viewport/pointer/fromOverlay";

/**
 * Mouse wheel zooms, pinch zooms smoothly, two-finger scroll pans. While the grab key is held,
 * scrolling rotates the view about the pointer: up is clockwise, down is counterclockwise.
 */
export function useWheel(
  base: ViewportBase,
  applyZoom: (anchor: Point, factor: number) => void,
  rotate: (direction: 1 | -1, at?: Point) => void,
) {
  const {
    ref,
    canvasId,
    navRef,
    transitioningRef,
    dragRef,
    cancelGlide,
    commit,
    setDrag,
  } = base;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    let frame = 0;
    let zoomFactor = 1;
    let zoomAnchor: Point = { x: 0, y: 0 };
    let panX = 0;
    let panY = 0;
    // Smooth scrolling adds up to one rotation step, so a trackpad doesn't spin the view
    let turned = 0;

    function flush() {
      frame = 0;

      if (zoomFactor !== 1) {
        applyZoom(zoomAnchor, zoomFactor);
        zoomFactor = 1;
      }

      if (panX !== 0 || panY !== 0) {
        const current = navRef.current;
        commit({
          ...current,
          camera: pan(current.camera, panX, panY),
        });
        panX = 0;
        panY = 0;
      }

      // Scrolling during a move: let React see the dragged positions, so that
      // off-screen culling does not use where the items started
      if (dragRef.current) setDrag(dragRef.current.rects);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(flush);
    }

    function onWheel(event: WheelEvent) {
      // The text editor is an overlay, but the wheel still zooms and pans over it
      const overEditor =
        event.target instanceof Element &&
        event.target.closest("[data-text-editor]") !== null;
      if (fromOverlay(event.target) && !overEditor) return;

      event.preventDefault();

      if (transitioningRef.current) return;

      cancelGlide();

      const bounds = element!.getBoundingClientRect();
      const anchor = localPoint(canvasId, bounds, event);

      const { deltaX, deltaY, deltaMode, ctrlKey } = event;

      if (!ctrlKey && usePanHeldStore.getState().canvasId === canvasId) {
        const notch = deltaMode !== 0 || Math.abs(deltaY) >= 50;
        turned += notch ? Math.sign(deltaY) * 50 : deltaY;
        if (Math.abs(turned) >= 50) {
          // The pointer as seen on screen, which is what a turn pivots on
          rotate(turned < 0 ? 1 : -1, {
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
          });
          turned = 0;
        }
        return;
      }
      turned = 0;

      if (ctrlKey) {
        const delta = Math.max(-25, Math.min(25, deltaY));
        zoomFactor *= Math.exp(-delta * 0.01);
        zoomAnchor = anchor;
      } else if (deltaMode !== 0 || (deltaX === 0 && Math.abs(deltaY) >= 50)) {
        zoomFactor *= deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
        zoomAnchor = anchor;
      } else {
        const move = unturnVector(turnOf(canvasId), -deltaX, -deltaY);
        panX += move.x;
        panY += move.y;
      }

      schedule();
    }

    element.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      element.removeEventListener("wheel", onWheel);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [
    applyZoom,
    rotate,
    cancelGlide,
    commit,
    setDrag,
    ref,
    canvasId,
    navRef,
    transitioningRef,
    dragRef,
  ]);
}
