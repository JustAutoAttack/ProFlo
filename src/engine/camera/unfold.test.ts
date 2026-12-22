import { describe, expect, test } from "vitest";
import { deriveSpaceStore } from "@/domain/canvas/deriveSpaceStore";
import { buildSamplePlan } from "@/test/fixtures/samplePlan";
import { planToLibrary } from "@/test/fixtures/planToLibrary";
import type { ChildSpaceItem } from "@/domain/canvas/space";
import { worldToScreen } from "./camera";
import { coverRect, rebaseIn } from "./rebase";
import {
  applyAffine,
  homeCamera,
  lerpRect,
  realAffine,
  thumbAffine,
  unfoldAmount,
  visibleRect,
} from "./unfold";

const store = deriveSpaceStore(planToLibrary(buildSamplePlan([])), {});
const root = store.spaces[store.rootId];
const item = root.items.find((i): i is ChildSpaceItem => i.kind === "space")!;
const child = store.spaces[item.spaceId];
const viewports = [
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 800, height: 1000 },
];

describe("sample data", () => {
  test("spaces have real, spread-out positions including negative ones", () => {
    const all = Object.values(store.spaces);
    expect(all.length).toBeGreaterThan(10);
    expect(all.some((s) => s.bounds.x < 0 && s.bounds.y < 0)).toBe(true);
    expect(all.every((s) => s.thumbSize.width < s.bounds.width)).toBe(true);
  });
});

describe("unfold", () => {
  test.each(viewports)("home view shows all the contents %#", (viewport) => {
    const home = homeCamera(child, item.home, viewport);
    for (const it of child.items) {
      const a = worldToScreen(home, { x: it.home.x, y: it.home.y });
      const b = worldToScreen(home, {
        x: it.home.x + it.home.width,
        y: it.home.y + it.home.height,
      });
      expect(a.x).toBeGreaterThanOrEqual(-0.5);
      expect(a.y).toBeGreaterThanOrEqual(-0.5);
      expect(b.x).toBeLessThanOrEqual(viewport.width + 0.5);
      expect(b.y).toBeLessThanOrEqual(viewport.height + 0.5);
    }
  });

  test.each(viewports)(
    "entering does not move a single pixel %#",
    (viewport) => {
      const cover = coverRect(item.home, viewport);
      const affine = realAffine(child, item.home, viewport);
      const inChild = rebaseIn(cover, affine);
      for (const it of child.items) {
        const viaChild = worldToScreen(inChild, { x: it.home.x, y: it.home.y });
        const p = applyAffine(affine, it.home);
        const viaParent = worldToScreen(cover, { x: p.x, y: p.y });
        expect(viaChild.x).toBeCloseTo(viaParent.x, 6);
        expect(viaChild.y).toBeCloseTo(viaParent.y, 6);
      }
    },
  );

  test("real positions stay inside the part of the frame you can see", () => {
    const viewport = viewports[0];
    const visible = visibleRect(item.home, viewport);
    const affine = realAffine(child, item.home, viewport);
    for (const it of child.items) {
      const r = applyAffine(affine, it.home);
      expect(r.x).toBeGreaterThanOrEqual(visible.x - 1e-6);
      expect(r.y).toBeGreaterThanOrEqual(visible.y - 1e-6);
      expect(r.x + r.width).toBeLessThanOrEqual(
        visible.x + visible.width + 1e-6,
      );
      expect(r.y + r.height).toBeLessThanOrEqual(
        visible.y + visible.height + 1e-6,
      );
    }
  });

  test("thumbnails sit inside their frame", () => {
    const affine = thumbAffine(child, item.home);
    for (const it of child.items) {
      const r = applyAffine(affine, it.thumb);
      expect(r.x).toBeGreaterThanOrEqual(item.home.x - 1e-6);
      expect(r.y).toBeGreaterThanOrEqual(item.home.y - 1e-6);
      expect(r.x + r.width).toBeLessThanOrEqual(
        item.home.x + item.home.width + 1e-6,
      );
      expect(r.y + r.height).toBeLessThanOrEqual(
        item.home.y + item.home.height + 1e-6,
      );
    }
  });

  test("unfold amount grows with size, from 0 to 1", () => {
    const vp = viewports[0];
    expect(unfoldAmount(50, 30, vp)).toBe(0);
    expect(unfoldAmount(vp.width, vp.height, vp)).toBe(1);
    expect(unfoldAmount(2 * vp.width, 2 * vp.height, vp)).toBe(1);
    let last = 0;
    for (let s = 0.1; s <= 1; s += 0.05) {
      const u = unfoldAmount(vp.width * s, vp.height * s, vp);
      expect(u).toBeGreaterThanOrEqual(last);
      last = u;
    }
  });

  test("lerp ends match", () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    const b = { x: 100, y: 50, width: 40, height: 20 };
    expect(lerpRect(a, b, 0)).toEqual(a);
    expect(lerpRect(a, b, 1)).toEqual(b);
  });
});
