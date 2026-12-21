import { describe, expect, test } from "vitest";
import { pickVariant } from "./imageVariants";

const variants = [
  { url: "small", width: 256 },
  { url: "medium", width: 1024 },
  { url: "original", width: 4000 },
];

describe("pickVariant", () => {
  test("small when it appears small", () => {
    expect(pickVariant(variants, 100, 1).url).toBe("small");
  });
  test("medium in between", () => {
    expect(pickVariant(variants, 600, 1).url).toBe("medium");
  });
  test("pixel ratio asks for more pixels", () => {
    expect(pickVariant(variants, 600, 2).url).toBe("original");
  });
  test("original beyond its resolution", () => {
    expect(pickVariant(variants, 9000, 1).url).toBe("original");
  });
});
