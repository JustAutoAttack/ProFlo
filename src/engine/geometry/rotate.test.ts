import { describe, expect, it } from "vitest";
import type { SpaceItem } from "@/domain/canvas/space";
import { hitRotateKnob, itemCenter, unturn } from "./rotate";

const item = (rotation?: number) =>
  ({
    home: { x: 0, y: 0, width: 100, height: 100 },
    rotation,
  }) as unknown as SpaceItem;

describe("unturn", () => {
  it("returns the point as is when the item is not rotated", () => {
    expect(unturn({ x: 10, y: 20 }, item())).toEqual({ x: 10, y: 20 });
  });

  it("turns a point back by the item's rotation about its middle", () => {
    const point = unturn({ x: 150, y: 50 }, item(90));
    expect(point.x).toBeCloseTo(50);
    expect(point.y).toBeCloseTo(-50);
  });
});

describe("itemCenter", () => {
  it("is the middle of the frame", () => {
    expect(itemCenter(item())).toEqual({ x: 50, y: 50 });
  });
});

describe("hitRotateKnob", () => {
  it("hits the knob above the top edge", () => {
    expect(hitRotateKnob(item(), { x: 50, y: -28 }, 1)).toBe(true);
  });

  it("misses elsewhere", () => {
    expect(hitRotateKnob(item(), { x: 50, y: 100 }, 1)).toBe(false);
  });

  it("follows the rotation", () => {
    // Turned 90 degrees, the knob is to the right of the item
    expect(hitRotateKnob(item(90), { x: 128, y: 50 }, 1)).toBe(true);
    expect(hitRotateKnob(item(90), { x: 50, y: -28 }, 1)).toBe(false);
  });
});
