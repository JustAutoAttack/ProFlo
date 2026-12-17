import { describe, expect, it } from "vitest";
import {
  gridOn,
  hslToHex,
  isDark,
  mixHex,
  normalizeHex,
  textOn,
} from "./color";

describe("normalizeHex", () => {
  it("accepts the usual spellings", () => {
    expect(normalizeHex("#ABCDEF")).toBe("#abcdef");
    expect(normalizeHex("abcdef")).toBe("#abcdef");
    expect(normalizeHex("#fa0")).toBe("#ffaa00");
    expect(normalizeHex("  FFF ")).toBe("#ffffff");
  });

  it("refuses anything else", () => {
    expect(normalizeHex("")).toBeNull();
    expect(normalizeHex("red")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
    expect(normalizeHex("#gggggg")).toBeNull();
  });
});

describe("hslToHex", () => {
  it("converts the corners", () => {
    expect(hslToHex(0, 0, 100)).toBe("#ffffff");
    expect(hslToHex(0, 0, 0)).toBe("#000000");
    expect(hslToHex(0, 100, 50)).toBe("#ff0000");
    expect(hslToHex(120, 100, 50)).toBe("#00ff00");
    expect(hslToHex(240, 100, 50)).toBe("#0000ff");
  });
});

describe("contrast helpers", () => {
  it("tells light from dark", () => {
    expect(isDark("#000000")).toBe(true);
    expect(isDark("#111827")).toBe(true);
    expect(isDark("#ffffff")).toBe(false);
    expect(isDark("#f4f1ea")).toBe(false);
  });

  it("mixes", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("picks grid and text colors that differ from the background", () => {
    for (const bg of ["#ffffff", "#111827", "#dbeafe"]) {
      expect(gridOn(bg)).not.toBe(bg);
      expect(textOn(bg)).not.toBe(bg);
    }
    expect(isDark(textOn("#111827"))).toBe(false);
    expect(isDark(textOn("#ffffff"))).toBe(true);
  });
});
