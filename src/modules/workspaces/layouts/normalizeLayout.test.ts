import { describe, expect, it } from "vitest";
import { normalizeLayout } from "./normalizeLayout";

describe("normalizeLayout", () => {
  it("rounds sizes to steps of eight", () => {
    expect(normalizeLayout(13)).toBe(16);
    expect(normalizeLayout(11)).toBe(8);
  });

  it("drops which tab and dock are active, at any depth", () => {
    expect(
      normalizeLayout({
        a: 13,
        activeGroup: "x",
        nested: [{ activeView: "y", w: 11 }],
      }),
    ).toEqual({ a: 16, nested: [{ w: 8 }] });
  });

  it("leaves other values alone", () => {
    expect(normalizeLayout("text")).toBe("text");
    expect(normalizeLayout(null)).toBeNull();
  });

  it("treats a jitter of a pixel as no change", () => {
    expect(normalizeLayout({ width: 300 })).toEqual(
      normalizeLayout({ width: 301 }),
    );
  });
});
