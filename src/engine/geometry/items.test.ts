import { describe, expect, it } from "vitest";
import { scaleGroup, selectionBounds } from "./items";

const origins = {
  a: { x: 0, y: 0, width: 100, height: 100 },
  b: { x: 300, y: 100, width: 100, height: 100 },
};
const box = { x: 0, y: 0, width: 400, height: 200 };

describe("scaleGroup", () => {
  it("scales sizes and spacing, keeping the opposite corner put", () => {
    const next = scaleGroup(origins, box, "se", { x: 400, y: 200 }, 0, 20);
    expect(next.a).toEqual({ x: 0, y: 0, width: 200, height: 200 });
    expect(next.b).toEqual({ x: 600, y: 200, width: 200, height: 200 });
  });

  it("anchors the bottom right when dragging the top left", () => {
    const next = scaleGroup(origins, box, "nw", { x: 200, y: 100 }, 0, 20);
    expect(next.b).toEqual({ x: 350, y: 150, width: 50, height: 50 });
  });

  it("stops when the whole selection reaches the minimum size", () => {
    const next = scaleGroup(origins, box, "se", { x: -999, y: -999 }, 0, 20);
    // The box's longer side ends at 20, so single items can be smaller
    expect(next.b.x + next.b.width - next.a.x).toBeCloseTo(20);
    expect(next.a.width).toBeCloseTo(5);
  });
});

describe("selectionBounds", () => {
  it("counts rotation", () => {
    const rect = { x: 0, y: 0, width: 100, height: 20 };
    const bounds = selectionBounds([{ rect, rotation: 90 }]);
    expect(bounds.width).toBeCloseTo(20);
    expect(bounds.height).toBeCloseTo(100);
  });
});
