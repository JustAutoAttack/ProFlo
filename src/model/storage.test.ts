import { describe, expect, it } from "vitest";
import { contentStats, storageBreakdown, STORAGE_KINDS } from "./storage";

const zero = {
  content: 0,
  previews: 0,
  autosaves: 0,
  trash: 0,
  database: 0,
};

describe("storageBreakdown", () => {
  it("adds up every kind and gives each a share", () => {
    const result = storageBreakdown({ ...zero, content: 300, database: 100 });
    expect(result.total).toBe(400);
    expect(result.slices.map((slice) => slice.kind)).toEqual([
      ...STORAGE_KINDS,
    ]);
    expect(result.slices[0].share).toBeCloseTo(0.75);
    expect(result.slices[STORAGE_KINDS.indexOf("database")].share).toBeCloseTo(
      0.25,
    );
  });

  it("treats bad numbers as nothing", () => {
    const result = storageBreakdown({
      ...zero,
      content: Number.NaN,
      previews: -5,
      autosaves: 10,
    });
    expect(result.total).toBe(10);
  });

  it("has no shares when nothing is stored", () => {
    const result = storageBreakdown(zero);
    expect(result.total).toBe(0);
    expect(result.slices.every((slice) => slice.share === 0)).toBe(true);
  });
});

describe("contentStats", () => {
  it("counts files, not how often they are used", () => {
    expect(contentStats({ a: 100, b: 50 })).toEqual({ files: 2, bytes: 150 });
  });

  it("is empty without files", () => {
    expect(contentStats({})).toEqual({ files: 0, bytes: 0 });
  });
});
