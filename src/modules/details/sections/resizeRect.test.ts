import { describe, expect, it } from "vitest";
import { MIN_SIZE } from "@/engine/geometry/items";
import { resizeAroundCenter } from "./resizeRect";

const rect = { x: 0, y: 0, width: 100, height: 50 };

describe("resizeAroundCenter", () => {
  it("keeps the center", () => {
    expect(resizeAroundCenter(rect, "w", 200, false)).toEqual({
      x: -50,
      y: 0,
      width: 200,
      height: 50,
    });
  });
  it("keeps proportions when locked", () => {
    expect(resizeAroundCenter(rect, "h", 100, true)).toEqual({
      x: -50,
      y: -25,
      width: 200,
      height: 100,
    });
  });
  it("refuses sizes below the minimum", () => {
    expect(resizeAroundCenter(rect, "w", MIN_SIZE - 1, false)).toBeNull();
  });
});
