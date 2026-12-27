import { describe, expect, it } from "vitest";
import { tally, type Described } from "./stats";

const things: Record<string, Described> = {
  "2": { kind: "space" },
  "3": { kind: "image", asset: "a" },
  "4": { kind: "image", asset: "a" },
  "5": { kind: "text" },
  "6": { kind: "space" },
  "7": { kind: "drawing" },
  "8": { kind: "image", asset: "b" },
};

// 1 is the root. Space 2 links back to the root and to itself, space 6 is nested in 2.
const inside: Record<string, string[]> = {
  "1": ["2", "8"],
  "2": ["3", "4", "5", "6", "2", "1"],
  "6": ["7", "3"],
};

const count = (root: string) =>
  tally(
    root,
    (space) => inside[space] ?? [],
    (id) => things[id] ?? null,
    { a: 100, b: 10 },
  );

describe("tally", () => {
  it("counts each kind, however deep", () => {
    expect(count("2")).toEqual({
      spaces: 1,
      images: 2,
      texts: 1,
      drawings: 1,
      shapes: 0,
      bytes: 100,
      textBytes: 0,
      drawingBytes: 0,
      shapeBytes: 0,
    });
  });

  it("counts a file once even when two images use it, and survives loops", () => {
    const all = count("1");
    expect(all.images).toBe(3);
    expect(all.bytes).toBe(110);
    expect(all.spaces).toBe(2);
  });
});
