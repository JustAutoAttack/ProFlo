import { useCallback, useEffect, useRef, useState } from "react";
import type { SpaceStore } from "@/domain/canvas/space";
import { useSessionStore } from "@/stores/canvas/session";
import { useCanvasStore } from "@/stores/canvas/canvas";
import type { Camera } from "@/engine/camera/camera";
import { glide, glideDuration } from "@/engine/camera/glide";
import {
  currentSpace,
  homeCameraFor,
  restoreNav,
  validChain,
  type Nav,
} from "@/engine/camera/nav";
import { fitRect, type Size } from "@/engine/camera/rebase";

/**
 * The canvas element, its measured size, the camera and path (`nav`), and gliding.
 * The refs are the source of truth for event handlers; state drives rendering.
 */
export function useViewport(store: SpaceStore, canvasId: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const sizeRef = useRef<Size>(size);

  const [nav, setNav] = useState<Nav>({
    path: [store.rootId],
    camera: { x: 0, y: 0, zoom: 1 },
  });
  const navRef = useRef<Nav>(nav);

  const cancelRef = useRef<(() => void) | null>(null);
  const transitioningRef = useRef(false);
  const [gliding, setGliding] = useState(false);

  const commit = useCallback((next: Nav) => {
    navRef.current = next;
    setNav(next);
  }, []);

  const cancelGlide = useCallback(() => {
    cancelRef.current?.();
    cancelRef.current = null;
    transitioningRef.current = false;
    setGliding(false);
  }, []);

  const startGlide = useCallback(
    (from: Camera, to: Camera, after?: () => void, transition = false) => {
      cancelGlide();
      transitioningRef.current = transition;
      setGliding(true);
      cancelRef.current = glide(
        from,
        to,
        glideDuration(from, to),
        (camera) => commit({ ...navRef.current, camera }),
        () => {
          cancelRef.current = null;
          transitioningRef.current = false;
          setGliding(false);
          after?.(); // may start another glide, so this comes last
        },
      );
    },
    [cancelGlide, commit],
  );

  // Measure the viewport. On the first measure, pick up where the person left off,
  // or fit the root's contents if that place is gone or there is nothing saved.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const first = sizeRef.current.width === 0;
      sizeRef.current = { width, height };
      setSize({ width, height });
      if (first && width > 0) {
        // A canvas opened on a space starts there, not at a saved view
        const asked = useCanvasStore.getState().takeOpening(canvasId);
        const opening = asked ? validChain(store, asked.map(String)) : null;
        const saved = useSessionStore.getState().viewportFor(canvasId);
        const restored = opening
          ? {
              path: opening,
              camera:
                homeCameraFor(store, opening, { width, height }) ??
                fitRect(
                  currentSpace(store, opening).bounds,
                  { width, height },
                  0.9,
                ),
            }
          : saved
            ? restoreNav(store, saved)
            : null;
        if (restored) {
          commit(restored);
        } else {
          const bounds = store.spaces[store.rootId].bounds;
          commit({
            path: [store.rootId],
            camera: fitRect(bounds, { width, height }, 0.9),
          });
        }
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [commit, store, canvasId]);

  return {
    store,
    canvasId,
    ref,
    size,
    sizeRef,
    nav,
    navRef,
    commit,
    gliding,
    transitioningRef,
    cancelGlide,
    startGlide,
  };
}
