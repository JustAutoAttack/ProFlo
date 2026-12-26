import { legacyId } from "@/domain/library/library";
import { describe, expect, it } from "vitest";
import { autoLayout, type LayoutItem } from "./autoLayout";

const item = (
  id: number,
  x: number,
  y: number,
  extra: Partial<LayoutItem> = {},
): LayoutItem => ({
  id: legacyId(id),
  rect: { x, y, width: 100, height: 100 },
  order: id,
  ...extra,
});

const positions = (result: ReturnType<typeof autoLayout>) =>
  Object.fromEntries(
    result.map((r) => [
      parseInt(r.placement.slice(-12), 16),
      [r.rect.x, r.rect.y] as const,
    ]),
  );

describe("autoLayout", () => {
  it("does nothing with one item or one group", () => {
    expect(autoLayout([item(1, 0, 0)], "grid")).toEqual([]);
    const group = [
      item(1, 0, 0, { group: legacyId(7) }),
      item(2, 300, 0, { group: legacyId(7) }),
    ];
    expect(autoLayout(group, "row")).toEqual([]);
  });

  it("lines up a row left to right from the top left", () => {
    const result = autoLayout([item(2, 500, 80), item(1, 0, 0)], "row");
    expect(positions(result)).toEqual({ 1: [0, 0], 2: [110, 0] });
  });

  it("lines up a column top to bottom", () => {
    const result = autoLayout([item(1, 40, 0), item(2, 0, 500)], "column");
    expect(positions(result)).toEqual({ 1: [0, 0], 2: [0, 110] });
  });

  it("makes a grid in reading order", () => {
    const items = [item(1, 0, 0), item(2, 300, 10), item(3, 0, 300)];
    expect(positions(autoLayout(items, "grid"))).toEqual({
      1: [0, 0],
      2: [110, 0],
      3: [0, 110],
    });
  });

  it("stacks in drawing order with a small step", () => {
    const result = autoLayout([item(2, 400, 0), item(1, 0, 0)], "stack");
    expect(positions(result)).toEqual({ 1: [0, 0], 2: [12, 12] });
  });

  it("moves a group as one item", () => {
    const items = [
      item(1, 0, 0, { group: legacyId(7) }),
      item(2, 0, 200, { group: legacyId(7) }),
      item(3, 600, 0),
    ];
    const at = positions(autoLayout(items, "row"));
    expect(at[2][1] - at[1][1]).toBe(200);
    expect(at[3][0]).toBeGreaterThan(100);
  });

  it("spaces a turned item by what is visible", () => {
    const wide = {
      ...item(1, 0, 0, { rotation: 90 }),
      rect: { x: 0, y: 0, width: 200, height: 100 },
    };
    const [first, second] = autoLayout([wide, item(2, 600, 0)], "row");
    // Turned, the first item is 100 wide and starts 50 in from its unturned edge
    expect(first.rect.x).toBeCloseTo(0);
    expect(second.rect.x).toBeCloseTo(160);
  });
});
