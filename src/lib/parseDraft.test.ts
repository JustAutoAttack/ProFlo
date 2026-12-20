import { describe, expect, it } from "vitest";
import { parseDraft } from "./parseDraft";

describe("parseDraft", () => {
  it("accepts a changed number", () => {
    expect(parseDraft("12", 10)).toBe(12);
  });
  it("accepts zero", () => {
    expect(parseDraft("0", 10)).toBe(0);
  });
  it.each(["", "  ", "abc"])("rejects %j", (draft) => {
    expect(parseDraft(draft, 10)).toBeNull();
  });
  it("rejects below the minimum", () => {
    expect(parseDraft("2", 10, 5)).toBeNull();
  });
  it("ignores a change that rounds to the same value", () => {
    expect(parseDraft("10.04", 10)).toBeNull();
  });
});
