import { describe, expect, it } from "vitest";
import type { BackupRow } from "./backupRows";
import {
  GB,
  limitOutlook,
  LIMIT_HEADROOM,
  MB,
  minLimitBytes,
  previewDeletions,
  sliderFloor,
  sliderScale,
  targetFor,
} from "./backupLimits";

function row(
  name: string,
  createdAt: number,
  bytes: number,
  extra: Partial<BackupRow> = {},
): BackupRow {
  return {
    name,
    path: `/vault/${name}`,
    kind: "auto",
    createdAt,
    bytes,
    pinned: false,
    readable: true,
    projects: 1,
    items: 1,
    images: 0,
    ...extra,
  };
}

describe("backup limits", () => {
  it("derives the target from the limit alone", () => {
    expect(targetFor(256, 8)).toBe(204);
    expect(targetFor(100, 90)).toBe(90);
    expect(targetFor(100, 200)).toBe(100);
  });

  it("needs room for two restore points and a little headroom, not for the images", () => {
    expect(minLimitBytes(100 * MB)).toBe(200 * MB + LIMIT_HEADROOM);
    expect(minLimitBytes(0)).toBe(LIMIT_HEADROOM);
    expect(minLimitBytes(2048)).toBeLessThan(5 * MB);
  });

  it("works out what a limit keeps and holds while writing", () => {
    expect(limitOutlook(3 * GB, 0.75 * GB, 10)).toEqual({
      fits: 4,
      keeps: 3,
      holds: 4,
    });
    expect(limitOutlook(3 * GB, 0.75 * GB, 2)).toEqual({
      fits: 4,
      keeps: 2,
      holds: 3,
    });
    expect(limitOutlook(GB, 0.75 * GB, 10)).toEqual({
      fits: 1,
      keeps: 0,
      holds: 0,
    });
    expect(limitOutlook(GB, 0, 10)).toBeNull();
    expect(limitOutlook(256 * MB, 2048, 10)?.keeps).toBe(10);
  });

  it("sizes the track around the limit, with a low floor for small libraries", () => {
    expect(sliderScale(4, 256)).toEqual({ max: 512, step: 8 });
    expect(sliderScale(4, 5120)).toEqual({ max: 10240, step: 64 });

    const scale = sliderScale(4, 256);
    expect(sliderFloor(4, scale)).toBe(8);
    expect(sliderFloor(300, scale)).toBe(304);
  });

  it("previews the oldest unpinned automatic restore points a smaller target would remove", () => {
    const rows = [1, 2, 3, 4, 5].map((n) => row(`a${n}`, n, 100));

    expect(
      previewDeletions(rows, {
        used: 500,
        target: 300,
        limit: 1_000_000,
        keep: 10,
        snapshotBytes: 100,
      }),
    ).toEqual({ count: 2, bytes: 200 });
  });

  it("skips pinned, manual and unreadable ones, and never the newest", () => {
    const rows = [
      row("old-pinned", 1, 100, { pinned: true }),
      row("manual", 2, 100, { kind: "manual", pinned: true }),
      row("broken", 3, 100, { readable: false }),
      row("a4", 4, 100),
      row("a5", 5, 100),
    ];

    expect(
      previewDeletions(rows, {
        used: 500,
        target: 0,
        limit: 1_000_000,
        keep: 1,
        snapshotBytes: 100,
      }),
    ).toEqual({ count: 1, bytes: 100 });
  });

  it("counts the room the next one needs when the limit is lowered", () => {
    const rows = [1, 2, 3, 4, 5].map((n) => row(`a${n}`, n, 100));

    expect(
      previewDeletions(rows, {
        used: 500,
        target: 1_000_000,
        limit: 550,
        keep: 10,
        snapshotBytes: 100,
      }),
    ).toEqual({ count: 1, bytes: 100 });
  });

  it("previews nothing when everything fits", () => {
    const rows = [1, 2].map((n) => row(`a${n}`, n, 100));

    expect(
      previewDeletions(rows, {
        used: 200,
        target: 1000,
        limit: 2000,
        keep: 10,
        snapshotBytes: 100,
      }),
    ).toEqual({ count: 0, bytes: 0 });
  });
});
