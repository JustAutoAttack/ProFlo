import { describe, expect, test } from "vitest";
import { MAX_ZOOM, screenToWorld, worldToScreen, zoomAt } from "./camera";

const camera = { x: 40, y: -20, zoom: 2 };

describe("camera", () => {
  test("screen and world conversions are inverses", () => {
    const point = { x: 13, y: 27 };
    expect(screenToWorld(camera, worldToScreen(camera, point))).toEqual(point);
  });

  test("zooming keeps the point under the cursor still", () => {
    const anchor = { x: 300, y: 200 };
    const before = screenToWorld(camera, anchor);
    const after = screenToWorld(zoomAt(camera, anchor, 1.25), anchor);

    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  test("zoom is clamped", () => {
    expect(zoomAt(camera, { x: 0, y: 0 }, 1000).zoom).toBe(MAX_ZOOM);
  });
});
