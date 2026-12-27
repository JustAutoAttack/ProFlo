import { describe, expect, it } from "vitest";
import { isOneGroup } from "./spaceRules";

describe("isOneGroup", () => {
  it("is false for an empty selection", () => {
    expect(isOneGroup([])).toBe(false);
  });

  it("is false when nothing is grouped", () => {
    expect(isOneGroup([null, null])).toBe(false);
    expect(isOneGroup([undefined])).toBe(false);
  });

  it("is true when every item shares one group", () => {
    expect(isOneGroup(["3", "3", "3"])).toBe(true);
  });

  it("is false when the groups differ", () => {
    expect(isOneGroup(["3", "4"])).toBe(false);
  });

  it("is false when only some items are grouped", () => {
    expect(isOneGroup(["3", null])).toBe(false);
  });
});
