import { describe, expect, it } from "vitest";
import { normalizeHex } from "@/domain/settings/color";
import { interpretHex } from "./hexEdit";

describe("interpretHex", () => {
  it("clears on empty text, committing only if a color was set", () => {
    expect(interpretHex("  ", "#111111")).toEqual({
      kind: "clear",
      commit: true,
    });
    expect(interpretHex("", null)).toEqual({ kind: "clear", commit: false });
  });
  it("reverts on something that is not a color", () => {
    expect(interpretHex("not a color", null)).toEqual({ kind: "revert" });
  });
  it("sets a valid color and skips the commit when unchanged", () => {
    const hex = normalizeHex("#ffffff")!;
    expect(interpretHex(" #ffffff ", null)).toEqual({
      kind: "set",
      hex,
      commit: true,
    });
    expect(interpretHex("#ffffff", hex)).toEqual({
      kind: "set",
      hex,
      commit: false,
    });
  });
});
