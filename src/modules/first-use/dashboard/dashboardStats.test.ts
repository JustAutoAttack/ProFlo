import { describe, expect, it } from "vitest";
import type { Counts } from "@/domain/library/stats";
import { totalBytes, totalCount } from "./dashboardStats";

const counts: Counts = {
  spaces: 2,
  images: 3,
  texts: 4,
  drawings: 5,
  shapes: 0,
  bytes: 1000,
  textBytes: 20,
  drawingBytes: 300,
  shapeBytes: 0,
};

describe("project totals", () => {
  it("counts every kind of item", () => {
    expect(totalCount(counts)).toBe(14);
  });

  it("adds image, text and drawing bytes", () => {
    expect(totalBytes(counts)).toBe(1320);
  });
});
