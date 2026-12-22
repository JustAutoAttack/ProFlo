import type { Point } from "@/engine/camera/camera";
import { currentSpace, validPath } from "@/engine/camera/nav";
import { drawingHit } from "@/engine/geometry/drawing";
import { useEraserStore } from "@/stores/canvas/eraser";
import { useErasingStore } from "@/engine/scene/erasing";
import type { ViewportController } from "@/engine/viewport/controller";

/** Marks the drawing under `world`, if any, for deletion. */
export function eraseAt(c: ViewportController, world: Point) {
  const { store, navRef, eraseRef, lastEraseRef, setErasing } = c;
  const marked = eraseRef.current;
  if (!marked) return;
  const nav = navRef.current;
  const items = currentSpace(store, validPath(store, nav.path)).items;
  const radius = useEraserStore.getState().size / 2 / nav.camera.zoom;
  // Test along the way from the last point too, so a fast stroke cannot skip over a line
  const last = lastEraseRef.current;
  lastEraseRef.current = world;
  const probes: Point[] = [world];
  if (last) {
    const distance = Math.hypot(world.x - last.x, world.y - last.y);
    const steps = Math.min(
      80,
      Math.ceil(distance / Math.max(radius / 2, 1e-4)),
    );
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      probes.push({
        x: last.x + (world.x - last.x) * t,
        y: last.y + (world.y - last.y) * t,
      });
    }
  }
  let changed = false;
  for (const item of items) {
    if (item.kind !== "drawing" || marked.has(item.id)) continue;
    const touched = probes.some((probe) =>
      drawingHit(item.home, item.rotation ?? 0, item.drawing, probe, radius),
    );
    if (touched) {
      marked.add(item.id);
      changed = true;
    }
  }
  if (changed) {
    setErasing([...marked]);
    useErasingStore.getState().set([...marked]);
  }
}
