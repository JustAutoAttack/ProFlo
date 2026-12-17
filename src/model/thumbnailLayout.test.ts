import { describe, expect, test } from "vitest";
import { packThumbnail } from "./thumbnailLayout";

const cases = [
  [1.5],
  [1.5, 0.67, 1],
  [4, 0.3, 1.78, 1, 1.5, 0.8, 2.2],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
];

describe("packThumbnail", () => {
  test.each(cases)(
    "fits inside its block and keeps aspect ratios %#",
    (...aspects) => {
      const { rects, width, height } = packThumbnail(aspects);
      expect(rects).toHaveLength(aspects.length);
      rects.forEach((r, i) => {
        expect(r.x).toBeGreaterThanOrEqual(-1e-9);
        expect(r.y).toBeGreaterThanOrEqual(-1e-9);
        expect(r.x + r.width).toBeLessThanOrEqual(width + 1e-9);
        expect(r.y + r.height).toBeLessThanOrEqual(height + 1e-9);
        expect(r.width / r.height).toBeCloseTo(aspects[i]);
      });
    },
  );

  test("nothing overlaps", () => {
    const { rects } = packThumbnail([4, 0.3, 1.78, 1, 1.5, 0.8, 2.2]);
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const apart =
          a.x + a.width <= b.x + 1e-9 ||
          b.x + b.width <= a.x + 1e-9 ||
          a.y + a.height <= b.y + 1e-9 ||
          b.y + b.height <= a.y + 1e-9;
        expect(apart).toBe(true);
      }
    }
  });

  test("empty input is harmless", () => {
    expect(packThumbnail([]).rects).toEqual([]);
  });
});
