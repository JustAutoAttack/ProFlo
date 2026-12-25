import type { Point } from "@/engine/camera/camera";
import { orbit, rotateAbout, uprightAngle } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { validPath } from "@/engine/camera/nav";
import type { DrawingData } from "@/domain/canvas/annotations";
import { useLibraryStore } from "@/stores/library/library";
import type { ViewportController } from "@/engine/viewport/controller";

/** Turns a finished brush stroke into a drawing object in the current space. */
export function finishStroke(c: ViewportController, points: Point[]) {
  const { store, navRef, brush, setLive } = c;
  const zoom = navRef.current.camera.zoom;
  const width = brush.size / zoom;
  const raw =
    points.length === 1
      ? [points[0], { x: points[0].x + 0.01 / zoom, y: points[0].y }]
      : points;
  // Measure the stroke in the view's upright frame, so its box is square to the screen
  const degrees = uprightAngle(turnOf(c.canvasId));
  const zero = { x: 0, y: 0 };
  const pts = raw.map((point) => rotateAbout(point, -degrees, zero));
  const xs = pts.map((point) => point.x);
  const ys = pts.map((point) => point.y);
  const pad = width / 2;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  const rect = {
    x: minX,
    y: minY,
    width: Math.max(Math.max(...xs) + pad - minX, width),
    height: Math.max(Math.max(...ys) + pad - minY, width),
  };
  const r6 = (v: number) => Number(v.toPrecision(6));
  const data: DrawingData = {
    width: r6(rect.width),
    height: r6(rect.height),
    strokes: [
      {
        color: brush.color,
        size: r6(width),
        points: pts.flatMap((point) => [
          r6(point.x - rect.x),
          r6(point.y - rect.y),
        ]),
      },
    ],
  };
  const parent = Number(validPath(store, navRef.current.path).slice(-1)[0]);
  void useLibraryStore
    .getState()
    .createContent(
      parent,
      "drawing",
      "Drawing",
      JSON.stringify(data),
      orbit(rect, degrees, zero),
    )
    .then(async (placement) => {
      const at = orbit(rect, degrees, zero);
      if (placement !== null && degrees) {
        await useLibraryStore
          .getState()
          .settle([{ placement, rect: at, rotation: degrees }]);
      }
      setLive(null);
    });
}
