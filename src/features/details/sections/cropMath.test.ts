import { describe, expect, it } from "vitest";
import { cropFromEdges, edgesFromCrop, parsePercent, room } from "./cropMath";

describe("crop edges", () => {
  it("has no edges for no crop", () => {
    expect(edgesFromCrop(undefined)).toEqual({
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
    });
  });
  it("round-trips", () => {
    const crop = { x: 0.1, y: 0.2, width: 0.7, height: 0.5 };
    const edges = edgesFromCrop(crop);
    expect(edges).toEqual({ left: 10, top: 20, right: 20, bottom: 30 });
    expect(cropFromEdges(edges)).toEqual(crop);
  });
  it("is null when nothing is cut", () => {
    expect(cropFromEdges({ left: 0, top: 0, right: 0, bottom: 0 })).toBeNull();
  });
  it("leaves the minimum visible", () => {
    expect(room(10, 0)).toBe(85);
  });
});

describe("parsePercent", () => {
  it.each(["", "  ", "abc"])("rejects %j", (text) => {
    expect(parsePercent(text, 0, 95)).toBeNull();
  });
  it("clamps and rounds to one decimal", () => {
    expect(parsePercent("150", 0, 95)).toBe(95);
    expect(parsePercent("-3", 0, 95)).toBe(0);
    expect(parsePercent("12.34", 0, 95)).toBe(12.3);
  });
});
