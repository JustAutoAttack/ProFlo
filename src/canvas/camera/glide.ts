import type { Camera } from "./camera";
import { easeInOut, interpolateCamera } from "./rebase";

/** About 300 ms for a short hop, a little longer for big zoom changes. */
export function glideDuration(from: Camera, to: Camera): number {
  return Math.min(700, 300 + 120 * Math.abs(Math.log(to.zoom / from.zoom)));
}

/** Animate the camera. Returns a function that cancels it. */
export function glide(
  from: Camera,
  to: Camera,
  durationMs: number,
  onFrame: (camera: Camera) => void,
  onDone: () => void,
): () => void {
  const start = performance.now();
  let raf = 0;
  let cancelled = false;

  const tick = (now: number) => {
    if (cancelled) return;
    const t = Math.min(1, (now - start) / durationMs);
    onFrame(t < 1 ? interpolateCamera(from, to, easeInOut(t)) : to);
    if (t < 1) raf = requestAnimationFrame(tick);
    else onDone();
  };

  raf = requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
  };
}
