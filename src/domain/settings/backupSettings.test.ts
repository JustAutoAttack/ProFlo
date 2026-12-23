import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  MACHINE_LOCAL_KEYS,
  MAX_BACKUP_KEEP,
  PORTABLE_KEYS,
  parseSettings,
  splitSettings,
} from "./settings";

const POLICY_KEYS = [
  "autoBackup",
  "autoBackupMinutes",
  "autoBackupKeep",
  "backupLimitMb",
  "backupTargetMb",
  "backupFolder",
] as const;

describe("backup settings", () => {
  it("starts with restore points on, every hour, keeping ten, in 256 MB trimmed to 204", () => {
    expect(DEFAULT_SETTINGS.autoBackup).toBe(true);
    expect(DEFAULT_SETTINGS.autoBackupMinutes).toBe(60);
    expect(DEFAULT_SETTINGS.autoBackupKeep).toBe(10);
    expect(DEFAULT_SETTINGS.backupLimitMb).toBe(256);
    expect(DEFAULT_SETTINGS.backupTargetMb).toBe(204);
    expect(DEFAULT_SETTINGS.backupFolder).toBe("");
  });

  it("keeps the whole backup policy on this computer, out of what travels", () => {
    const { portable, machineLocal } = splitSettings({
      ...DEFAULT_SETTINGS,
      backupFolder: "D:\\Backups",
    });

    for (const key of POLICY_KEYS) {
      expect(MACHINE_LOCAL_KEYS).toContain(key);
      expect((PORTABLE_KEYS as readonly string[]).includes(key)).toBe(false);
      expect(key in portable).toBe(false);
      expect(key in machineLocal).toBe(true);
    }

    expect(machineLocal.backupFolder).toBe("D:\\Backups");
  });

  it("reads saved choices", () => {
    const read = parseSettings(
      JSON.stringify({
        autoBackup: false,
        autoBackupMinutes: 30,
        autoBackupKeep: 5,
        backupLimitMb: 2000,
        backupTargetMb: 1500,
        backupFolder: "  /Volumes/Backups  ",
      }),
    );

    expect(read.autoBackup).toBe(false);
    expect(read.autoBackupMinutes).toBe(30);
    expect(read.autoBackupKeep).toBe(5);
    expect(read.backupLimitMb).toBe(2000);
    expect(read.backupTargetMb).toBe(1500);
    expect(read.backupFolder).toBe("/Volumes/Backups");
  });

  it("never keeps more than ten", () => {
    expect(MAX_BACKUP_KEEP).toBe(10);

    expect(
      parseSettings(JSON.stringify({ autoBackupKeep: 11 })).autoBackupKeep,
    ).toBe(10);

    expect(
      parseSettings(JSON.stringify({ autoBackupKeep: 10 })).autoBackupKeep,
    ).toBe(10);

    expect(
      parseSettings(JSON.stringify({ autoBackupKeep: 7 })).autoBackupKeep,
    ).toBe(7);
  });

  it("falls back to the defaults for nonsense", () => {
    const read = parseSettings(
      JSON.stringify({
        autoBackup: "yes",
        autoBackupMinutes: 1,
        autoBackupKeep: 5000,
        backupLimitMb: 1,
        backupTargetMb: "lots",
        backupFolder: 7,
      }),
    );

    expect(read.autoBackup).toBe(true);
    expect(read.autoBackupMinutes).toBe(60);
    expect(read.autoBackupKeep).toBe(10);
    expect(read.backupLimitMb).toBe(256);
    expect(read.backupTargetMb).toBe(204);
    expect(read.backupFolder).toBe("");
  });

  it("never lets the target sit above the limit", () => {
    const small = parseSettings(JSON.stringify({ backupLimitMb: 100 }));

    expect(small.backupLimitMb).toBe(100);
    expect(small.backupTargetMb).toBe(100);

    const high = parseSettings(
      JSON.stringify({ backupLimitMb: 2000, backupTargetMb: 9000 }),
    );

    expect(high.backupTargetMb).toBe(2000);
  });

  it("opens settings saved before backups had choices", () => {
    const old = parseSettings(JSON.stringify({ theme: "dark" }));

    expect(old.theme).toBe("dark");
    expect(old.autoBackup).toBe(true);
    expect(old.backupLimitMb).toBe(256);
  });
});
