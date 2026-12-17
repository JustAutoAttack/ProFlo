import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseSettings, splitSettings } from "./settings";

describe("color and notice settings", () => {
  it("reads valid values", () => {
    const settings = parseSettings(
      JSON.stringify({
        spaceBackground: "#ABC",
        spaceBorder: "#112233",
        showNotices: false,
        hiddenNotices: ["delete", "bogus", "delete", "backup"],
      }),
    );
    expect(settings.spaceBackground).toBe("#aabbcc");
    expect(settings.spaceBorder).toBe("#112233");
    expect(settings.showNotices).toBe(false);
    expect(settings.hiddenNotices).toEqual(["backup", "delete"]);
  });

  it("falls back to the defaults for anything invalid", () => {
    const settings = parseSettings(
      JSON.stringify({
        spaceBackground: "red",
        showNotices: "yes",
        hiddenNotices: "delete",
      }),
    );
    expect(settings.spaceBackground).toBe(DEFAULT_SETTINGS.spaceBackground);
    expect(settings.showNotices).toBe(true);
    expect(settings.hiddenNotices).toEqual([]);
  });

  it("travels in a backup", () => {
    const { portable, machineLocal } = splitSettings(DEFAULT_SETTINGS);
    expect("spaceBackground" in portable).toBe(true);
    expect("hiddenNotices" in portable).toBe(true);
    expect("showNotices" in machineLocal).toBe(false);
  });
});
