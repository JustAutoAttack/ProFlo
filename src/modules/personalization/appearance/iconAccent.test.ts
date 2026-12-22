import { describe, expect, it } from "vitest";
import { ctaCss, customAccentCss, hslToRgb, samplePalette } from "./iconAccent";

const SIZE = 64;

/** A square image with a ring whose hue equals its angle, clockwise from the top. */
function ring(): number[] {
  const data: number[] = [];
  const middle = SIZE / 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = x + 0.5 - middle;
      const dy = middle - (y + 0.5);
      const radius = Math.hypot(dx, dy);
      if (radius < 12 || radius > 28) {
        data.push(0, 0, 0, 0);
        continue;
      }
      let angle = (Math.atan2(dx, dy) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      const [r, g, b] = hslToRgb(angle, 0.9, 0.5);
      data.push(r, g, b, 255);
    }
  }
  return data;
}

function flat(r: number, g: number, b: number, a: number, count: number) {
  const data: number[] = [];
  for (let i = 0; i < count; i++) data.push(r, g, b, a);
  return data;
}

const channel = (color: string, index: number) =>
  parseInt(color.slice(1 + index * 2, 3 + index * 2), 16);

describe("samplePalette", () => {
  it("follows the colors around the ring, clockwise from the top", () => {
    const palette = samplePalette(ring(), SIZE);
    expect(palette).not.toBeNull();
    expect(palette!.stops).toHaveLength(36);
    expect(palette!.gradient).toContain("conic-gradient(from 0deg");
    const top = palette!.stops[0];
    expect(channel(top, 0)).toBeGreaterThan(200);
    expect(channel(top, 2)).toBeLessThan(80);
    const right = palette!.stops[9];
    expect(channel(right, 1)).toBeGreaterThan(channel(right, 0));
    expect(channel(right, 1)).toBeGreaterThan(channel(right, 2));
    const bottom = palette!.stops[18];
    expect(channel(bottom, 0)).toBeLessThan(80);
    expect(channel(bottom, 2)).toBeGreaterThan(200);
  });

  it("gives the main color as an exact hex", () => {
    const palette = samplePalette(ring(), SIZE);
    expect(palette!.color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("returns null for an icon with no color", () => {
    expect(samplePalette(flat(128, 128, 128, 255, 100))).toBeNull();
    expect(samplePalette(flat(0, 0, 0, 0, 100))).toBeNull();
    expect(samplePalette([])).toBeNull();
  });
});

describe("ctaCss", () => {
  it("sets the call-to-action color and its gradient", () => {
    const palette = samplePalette(ring(), SIZE)!;
    const css = ctaCss(palette);
    expect(css).toContain(`--cta:${palette.color}`);
    expect(css).toContain("--cta-foreground:");
    expect(css).toContain("--cta-gradient:conic-gradient(");
  });
});

describe("customAccentCss", () => {
  it("builds the accent variables from the chosen color", () => {
    const css = customAccentCss("#3b82f6");
    expect(css).toContain('html:root[data-accent="custom"]{');
    expect(css).toContain("--primary:#3b82f6");
    expect(css).toContain("--accent-gradient:");
  });
});
