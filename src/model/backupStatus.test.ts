import { describe, expect, it } from "vitest";
import {
  meterFraction,
  meterState,
  totalBytes,
  type BackupBlocked,
  type BackupStatus,
} from "./backupStatus";

const MB = 1024 ** 2;

const status: BackupStatus = {
  folder: "/backups",
  available: true,
  used: 10 * MB,
  limit: 30 * MB,
  target: 20 * MB,
  keep: 10,
  snapshots: 2,
  unreadable: 0,
  lastBackup: 0,
  poolBytes: 0,
  newestBytes: 0,
  sameDrive: false,
};

const blocked: BackupBlocked = {
  needed: 40 * MB,
  limit: 30 * MB,
  message: "Full",
};

describe("backup meter", () => {
  it("is normal while the restore points are under their target", () => {
    expect(meterState(status, null)).toBe("normal");
  });

  it("turns over target between the target and the near-limit mark", () => {
    expect(meterState({ ...status, used: 22 * MB }, null)).toBe("overTarget");
  });

  it("turns near limit at nine tenths of the limit", () => {
    expect(meterState({ ...status, used: 26.9 * MB }, null)).toBe("overTarget");
    expect(meterState({ ...status, used: 27 * MB }, null)).toBe("nearLimit");
    expect(meterState({ ...status, used: 30 * MB }, null)).toBe("nearLimit");
  });

  it("says the folder is unavailable when the drive is not there", () => {
    expect(meterState({ ...status, available: false }, null)).toBe(
      "unavailable",
    );
  });

  it("puts a save that cannot fit above everything else", () => {
    expect(meterState({ ...status, available: false }, blocked)).toBe(
      "blocked",
    );
    expect(meterState(status, blocked)).toBe("blocked");
  });

  it("measures how full it is, kept between 0 and 1", () => {
    expect(meterFraction(status)).toBeCloseTo(1 / 3);
    expect(meterFraction({ ...status, used: 50 * MB })).toBe(1);
    expect(meterFraction({ ...status, limit: 0 })).toBe(0);
  });

  it("counts the images restore points use apart from the limit", () => {
    const withImages = { ...status, used: 2048, poolBytes: 39 * MB };
    expect(meterState(withImages, null)).toBe("normal");
    expect(meterFraction(withImages)).toBeLessThan(0.001);
    expect(totalBytes(withImages)).toBe(2048 + 39 * MB);
  });
});
