import { describe, expect, test } from "vitest";
import {
  layoutThumbnail,
  parseThumbMode,
  resolveThumbMode,
  squareMosaic,
  type ThumbSource,
} from "./thumbnailMode";

function item(id: number, kind: ThumbSource["kind"], x: number): ThumbSource {
  return { kind, id: String(id), home: { x, y: 0, width: 100, height: 80 } };
}

const items = [item(1, "image", -300), item(2, "text", -100)];

describe("thumbnails", () => {
  test("preserve keeps the layout, moved to the origin", () => {
    const { rects, width } = layoutThumbnail(items, "preserve");
    expect(rects[0].x).toBe(0);
    expect(rects[1].x).toBe(200);
    expect(width).toBe(300);
  });

  test("images shrinks everything else to a point", () => {
    const { rects } = layoutThumbnail(items, "images");
    expect(rects[1].width).toBeLessThan(0.01);
  });

  test("a mosaic keeps aspect ratios and stays near square", () => {
    const { rects, width, height } = squareMosaic([1, 1, 1, 1]);
    for (const r of rects) expect(r.width / r.height).toBeCloseTo(1);
    expect(width / height).toBeCloseTo(1, 1);
  });

  test("a space with no choice follows the default", () => {
    expect(parseThumbMode("nonsense")).toBe("auto");
    expect(resolveThumbMode("auto")).toBe("preserve");
    expect(resolveThumbMode("arrange")).toBe("arrange");
  });
});
