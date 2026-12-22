import { describe, expect, it } from "vitest";
import type { TextData } from "@/domain/canvas/annotations";
import {
  patchStrokes,
  patchText,
  shownTextSize,
  type DrawingData,
} from "./annotationEdits";

describe("patchText", () => {
  it("merges the patch into the data", () => {
    const data = { size: 12, bold: false } as unknown as TextData;
    expect(JSON.parse(patchText(data, { bold: true }))).toEqual({
      size: 12,
      bold: true,
    });
  });
});

describe("patchStrokes", () => {
  it("overwrites color and size on every stroke", () => {
    const data = {
      strokes: [
        { color: "#000000", size: 1 },
        { color: "#111111", size: 2 },
      ],
    } as unknown as DrawingData;
    const next = JSON.parse(patchStrokes(data, { color: "#ff0000", size: 5 }));
    expect(next.strokes).toEqual([
      { color: "#ff0000", size: 5 },
      { color: "#ff0000", size: 5 },
    ]);
  });
});

describe("shownTextSize", () => {
  it("uses the set size when auto-fit is off", () => {
    const data = { autoFit: false, size: 12.34 } as unknown as TextData;
    expect(shownTextSize(data, 100, 100)).toEqual({
      fitted: 12.34,
      shown: 12.3,
    });
  });
});
