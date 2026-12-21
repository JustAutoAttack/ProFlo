import { describe, expect, it } from "vitest";
import { widthWithin } from "./panelActions";

describe("widthWithin", () => {
  it("widens a dock that is too narrow for the panel", () => {
    expect(widthWithin(200, 300)).toBe(300);
  });

  it("leaves a wide enough dock alone", () => {
    expect(widthWithin(500, 300)).toBeUndefined();
    expect(widthWithin(300, 300)).toBeUndefined();
    expect(widthWithin(300, undefined)).toBeUndefined();
  });
});
