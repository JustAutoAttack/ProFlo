import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  MACHINE_LOCAL_KEYS,
  PORTABLE_KEYS,
  parseSettings,
  splitSettings,
} from "./settings";

describe("backup settings", () => {
  it("starts with auto-backup on, every hour, keeping ten", () => {
    expect(DEFAULT_SETTINGS.autoBackup).toBe(true);
    expect(DEFAULT_SETTINGS.autoBackupMinutes).toBe(60);
    expect(DEFAULT_SETTINGS.autoBackupKeep).toBe(10);
    expect(DEFAULT_SETTINGS.backupFolder).toBe("");
  });

  it("keeps the backup folder out of what travels in a backup", () => {
    const { portable, machineLocal } = splitSettings({
      ...DEFAULT_SETTINGS,
      backupFolder: "D:\\Backups",
    });
    expect("backupFolder" in portable).toBe(false);
    expect(machineLocal.backupFolder).toBe("D:\\Backups");
    expect(MACHINE_LOCAL_KEYS).toContain("backupFolder");
    expect(PORTABLE_KEYS).toContain("autoBackupMinutes");
    expect(PORTABLE_KEYS).toContain("autoBackupKeep");
  });

  it("reads saved choices", () => {
    const read = parseSettings(
      JSON.stringify({
        autoBackup: false,
        autoBackupMinutes: 30,
        autoBackupKeep: 5,
        backupFolder: "  /Volumes/Backups  ",
      }),
    );
    expect(read.autoBackup).toBe(false);
    expect(read.autoBackupMinutes).toBe(30);
    expect(read.autoBackupKeep).toBe(5);
    expect(read.backupFolder).toBe("/Volumes/Backups");
  });

  it("falls back to the defaults for nonsense", () => {
    const read = parseSettings(
      JSON.stringify({
        autoBackup: "yes",
        autoBackupMinutes: 1,
        autoBackupKeep: 5000,
        backupFolder: 7,
      }),
    );
    expect(read.autoBackup).toBe(true);
    expect(read.autoBackupMinutes).toBe(60);
    expect(read.autoBackupKeep).toBe(10);
    expect(read.backupFolder).toBe("");
  });

  it("opens settings saved before backups had choices", () => {
    const old = parseSettings(JSON.stringify({ theme: "dark" }));
    expect(old.theme).toBe("dark");
    expect(old.autoBackup).toBe(true);
  });
});
