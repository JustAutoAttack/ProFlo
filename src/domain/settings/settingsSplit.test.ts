import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  MACHINE_LOCAL_KEYS,
  MAX_PROFILE_NAME,
  PORTABLE_KEYS,
  joinSettings,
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

  it("joins the halves again, so nothing is lost on the way through", () => {
    const original = {
      ...DEFAULT_SETTINGS,
      profileName: "Sam",
      closeToTray: false,
    };
    const { portable, machineLocal } = splitSettings(original);
    const joined = joinSettings(
      JSON.stringify(portable),
      JSON.stringify(machineLocal),
    );
    expect(parseSettings(joined)).toEqual(original);
  });

  it("trusts each half only for its own keys", () => {
    const joined = JSON.parse(
      joinSettings(
        JSON.stringify({ theme: "dark", backupFolder: "/from-a-backup" }),
        JSON.stringify({
          backupFolder: "/mine",
          closeToTray: false,
          theme: "light",
        }),
      ) as string,
    );
    expect(joined.theme).toBe("dark");
    expect(joined.backupFolder).toBe("/mine");
    expect(joined.closeToTray).toBe(false);
    const alone = JSON.parse(
      joinSettings(
        JSON.stringify({ backupFolder: "/from-a-backup" }),
        null,
      ) as string,
    );
    expect("backupFolder" in alone).toBe(false);
  });

  it("joins nothing to nothing, and survives damaged halves", () => {
    expect(joinSettings(null, null)).toBeNull();
    expect(joinSettings("", "")).toBeNull();
    const damaged = joinSettings(
      "nonsense",
      JSON.stringify({ closeToTray: false }),
    );
    expect(parseSettings(damaged).closeToTray).toBe(false);
    expect(parseSettings(joinSettings("[1]", "7")).theme).toBe(
      DEFAULT_SETTINGS.theme,
    );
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
