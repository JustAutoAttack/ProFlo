import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  MACHINE_LOCAL_KEYS,
  MAX_PROFILE_NAME,
  PORTABLE_KEYS,
  parseSettings,
  splitSettings,
} from "./settings";

describe("settings split", () => {
  it("files every setting as portable or machine-local, never both", () => {
    const filed = [...PORTABLE_KEYS, ...MACHINE_LOCAL_KEYS].sort();
    expect(filed).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
    expect(new Set(filed).size).toBe(filed.length);
  });

  it("splits the settings into the two halves", () => {
    const { portable, machineLocal } = splitSettings({
      ...DEFAULT_SETTINGS,
      profileName: "Sam",
    });
    expect(portable.profileName).toBe("Sam");
    expect(Object.keys(portable).sort()).toEqual([...PORTABLE_KEYS].sort());
    expect(Object.keys(machineLocal)).toEqual([...MACHINE_LOCAL_KEYS]);
  });

  it("reads the profile name and accent, with safe fallbacks", () => {
    const read = parseSettings(
      JSON.stringify({ profileName: "  Sam  ", accent: "custom" }),
    );
    expect(read.profileName).toBe("Sam");
    expect(read.accent).toBe("custom");
    // "icon" was an accent in older versions; it now falls back to the default
    const old = parseSettings(JSON.stringify({ accent: "icon" }));
    expect(old.accent).toBe("neutral");
    const bad = parseSettings(JSON.stringify({ profileName: 4, accent: "x" }));
    expect(bad.profileName).toBe("");
    expect(bad.accent).toBe("neutral");
    const long = parseSettings(
      JSON.stringify({ profileName: "a".repeat(MAX_PROFILE_NAME + 20) }),
    );
    expect(long.profileName).toHaveLength(MAX_PROFILE_NAME);
  });

  it("opens settings saved before these fields existed", () => {
    const old = parseSettings(JSON.stringify({ theme: "dark" }));
    expect(old.theme).toBe("dark");
    expect(old.accent).toBe(DEFAULT_SETTINGS.accent);
  });
});
