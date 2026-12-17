import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseSettings } from "./settings";

describe("parseSettings", () => {
  it("uses the defaults when nothing was saved", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("")).toEqual(DEFAULT_SETTINGS);
  });

  it("uses the defaults for text that is not settings", () => {
    expect(parseSettings("not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("42")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("null")).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid values", () => {
    const saved = JSON.stringify({ theme: "dark", confirmDelete: false });
    expect(parseSettings(saved)).toEqual({
      ...DEFAULT_SETTINGS,
      theme: "dark",
      confirmDelete: false,
    });
  });

  it("replaces only the invalid fields", () => {
    const saved = JSON.stringify({ theme: "purple", confirmDelete: false });
    expect(parseSettings(saved)).toEqual({
      ...DEFAULT_SETTINGS,
      confirmDelete: false,
    });
  });

  it("ignores settings it does not know, and fills in ones added later", () => {
    const saved = JSON.stringify({ theme: "light", somethingNew: 1 });
    expect(parseSettings(saved)).toEqual({
      ...DEFAULT_SETTINGS,
      theme: "light",
    });
  });
});
