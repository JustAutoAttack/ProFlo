import { describe, expect, test } from "vitest";
import { worldToScreen, type Camera } from "./camera";
import {
  coverRect,
  coversViewport,
  fitRect,
  interpolateCamera,
  rebaseIn,
  rebaseOut,
  type Affine,
} from "./rebase";

const frame = { x: 80, y: 110, width: 420, height: 280 };
const camera: Camera = { x: -35, y: 12, zoom: 3.2 };
const viewport = { width: 1440, height: 900 };
const map: Affine = { scale: 0.07, x: 130, y: -40 };

describe("rebase", () => {
  test("entering keeps every pixel where it was", () => {
    const inChild = rebaseIn(camera, map);
    const childPoint = { x: 300, y: 222 };
    const parentPoint = {
      x: childPoint.x * map.scale + map.x,
      y: childPoint.y * map.scale + map.y,
    };

    const viaChild = worldToScreen(inChild, childPoint);
    const viaParent = worldToScreen(camera, parentPoint);
    expect(viaChild.x).toBeCloseTo(viaParent.x);
    expect(viaChild.y).toBeCloseTo(viaParent.y);
  });

  test("leaving undoes entering", () => {
    const back = rebaseOut(rebaseIn(camera, map), map);
    expect(back.x).toBeCloseTo(camera.x);
    expect(back.y).toBeCloseTo(camera.y);
    expect(back.zoom).toBeCloseTo(camera.zoom);
  });

  test("six levels in and out returns to the start", () => {
    let c = camera;
    for (let i = 0; i < 6; i++) c = rebaseIn(c, map);
    for (let i = 0; i < 6; i++) c = rebaseOut(c, map);
    expect(c.zoom).toBeCloseTo(camera.zoom, 6);
    expect(c.x).toBeCloseTo(camera.x, 6);
  });
});

describe("fit and cover", () => {
  test("fitRect centers the rect and fits the tighter side", () => {
    const fit = fitRect(frame, viewport);
    const center = worldToScreen(fit, {
      x: frame.x + frame.width / 2,
      y: frame.y + frame.height / 2,
    });
    expect(center.x).toBeCloseTo(viewport.width / 2);
    expect(center.y).toBeCloseTo(viewport.height / 2);
    expect(fit.zoom).toBeCloseTo(Math.min(1440 / 420, 900 / 280));
  });

  test("a fitted frame does not cover the viewport, a covered one does", () => {
    expect(coversViewport(fitRect(frame, viewport), frame, viewport)).toBe(
      false,
    );
    const cover = coverRect(frame, viewport);
    expect(coversViewport(cover, frame, viewport)).toBe(true);
    expect(cover.zoom).toBeCloseTo(Math.max(1440 / 420, 900 / 280));
  });
});

describe("interpolateCamera", () => {
  const a: Camera = { x: 10, y: 20, zoom: 1 };
  const b: Camera = { x: -300, y: -120, zoom: 9 };

  test("hits both ends", () => {
    const end = interpolateCamera(a, b, 1);
    expect(interpolateCamera(a, b, 0).zoom).toBeCloseTo(a.zoom);
    expect(end.zoom).toBeCloseTo(b.zoom);
    expect(end.x).toBeCloseTo(b.x);
    expect(end.y).toBeCloseTo(b.y);
  });

  test("zoom changes at a steady rate", () => {
    expect(interpolateCamera(a, b, 0.5).zoom).toBeCloseTo(3);
  });

  test("pure pan when zoom is equal", () => {
    const mid = interpolateCamera(
      { x: 0, y: 0, zoom: 2 },
      { x: 100, y: 40, zoom: 2 },
      0.5,
    );
    expect(mid).toEqual({ x: 50, y: 20, zoom: 2 });
  });
});
