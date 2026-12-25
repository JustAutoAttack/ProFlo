import { useCallback, useEffect, useRef } from "react";
import type { Point } from "@/engine/camera/camera";
import {
  NO_TURN,
  keepPivot,
  mirrored,
  rotated,
  type FlipAxis,
  type Turn,
} from "@/engine/camera/turn";
import type { ViewportBase } from "@/engine/viewport/baseTypes";
import { fromOverlay } from "@/engine/viewport/pointer/fromOverlay";
import {
  turnOf,
  useViewTurnStore,
} from "@/stores/canvas/viewTurn";

/**
 * Rotating and mirroring this canvas's view. The pivot is the given screen position, else
 * the pointer if it is over the canvas, else the middle of the view.
 */
export function useViewTurn(base: ViewportBase) {
  const {
    ref,
    canvasId,
    navRef,
    sizeRef,
    dragRef,
    transitioningRef,
    cancelGlide,
    commit,
  } = base;
  const pointer = useRef<Point | null>(null);
  const turn = useViewTurnStore((state) => state.turns[canvasId]) ?? NO_TURN;
  const step = useViewTurnStore((state) => state.step);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const move = (event: PointerEvent) => {
      // Over a button, the middle of the view is meant
      if (fromOverlay(event.target)) {
        pointer.current = null;
        return;
      }
      const box = element.getBoundingClientRect();
      pointer.current = {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      };
    };
    const leave = () => (pointer.current = null);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
    };
  }, [ref]);

  const change = useCallback(
    (next: (now: Turn) => Turn, at?: Point) => {
      const size = sizeRef.current;
      // Turning in the middle of a drag or a transition would make things jump
      if (size.width === 0 || dragRef.current || transitioningRef.current) {
        return;
      }
      cancelGlide();
      const from = turnOf(canvasId);
      const to = next(from);
      const pivot = at ??
        pointer.current ?? { x: size.width / 2, y: size.height / 2 };
      const current = navRef.current;
      useViewTurnStore.getState().set(canvasId, to);
      commit({
        ...current,
        camera: keepPivot(current.camera, size, pivot, from, to),
      });
    },
    [canvasId, navRef, sizeRef, dragRef, transitioningRef, cancelGlide, commit],
  );

  /** One step: 1 is clockwise, -1 the other way. */
  const rotate = useCallback(
    (direction: 1 | -1, at?: Point) =>
      change(
        (now) =>
          rotated(now, direction * useViewTurnStore.getState().step),
        at,
      ),
    [change],
  );
  const flip = useCallback(
    (axis: FlipAxis, at?: Point) => change((now) => mirrored(now, axis), at),
    [change],
  );
  const reset = useCallback(
    (at?: Point) => change(() => NO_TURN, at),
    [change],
  );

  return { turn, step, rotate, flip, reset };
}
