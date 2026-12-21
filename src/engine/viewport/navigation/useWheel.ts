import { useEffect } from "react";
import { pan, type Point } from "@/engine/camera/camera";
import type { ViewportBase } from "@/engine/viewport/baseTypes";
import { ZOOM_STEP } from "@/engine/viewport/constants";
import { fromOverlay } from "@/engine/viewport/pointer/fromOverlay";

/** Mouse wheel zooms, pinch zooms smoothly, two-finger scroll pans. */
export function useWheel(
  base: ViewportBase,
  applyZoom: (anchor: Point, factor: number) => void,
) {
  const { ref, navRef, transitioningRef, dragRef, cancelGlide, commit } = base;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // Added by hand because React's onWheel cannot call preventDefault
    function onWheel(event: WheelEvent) {
      if (fromOverlay(event.target)) return;
      event.preventDefault();
      if (transitioningRef.current || dragRef.current) return;
      cancelGlide();
      const bounds = element!.getBoundingClientRect();
      const anchor = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };
      const { deltaX, deltaY, deltaMode, ctrlKey } = event;

      if (ctrlKey) {
        // Trackpad pinch: smooth zoom
        const delta = Math.max(-25, Math.min(25, deltaY));
        applyZoom(anchor, Math.exp(-delta * 0.01));
      } else if (deltaMode !== 0 || (deltaX === 0 && Math.abs(deltaY) >= 50)) {
        // Looks like a mouse wheel notch: one zoom step
        applyZoom(anchor, deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
      } else {
        // Trackpad two-finger scroll: pan
        const current = navRef.current;
        commit({ ...current, camera: pan(current.camera, -deltaX, -deltaY) });
      }
    }

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [applyZoom, cancelGlide, commit, ref, navRef, transitioningRef, dragRef]);
}
