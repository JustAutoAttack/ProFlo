/** The kinds of thing ProFlo stores on disk, in the order they are drawn. */
export const STORAGE_KINDS = [
  "content",
  "previews",
  "autosaves",
  "database",
  "trash",
] as const;
export type StorageKind = (typeof STORAGE_KINDS)[number];

export type StorageBytes = Record<StorageKind, number>;

export type StorageSlice = {
  kind: StorageKind;
  bytes: number;
  /** This kind's share of the total, 0 to 1. */
  share: number;
};

export type StorageBreakdown = {
  total: number;
  slices: StorageSlice[];
};

function clean(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** The total and each kind's share of it. Bad numbers count as nothing. */
export function storageBreakdown(bytes: StorageBytes): StorageBreakdown {
  const total = STORAGE_KINDS.reduce(
    (sum, kind) => sum + clean(bytes[kind]),
    0,
  );
  return {
    total,
    slices: STORAGE_KINDS.map((kind) => ({
      kind,
      bytes: clean(bytes[kind]),
      share: total > 0 ? clean(bytes[kind]) / total : 0,
    })),
  };
}

/**
 * The imported files ProFlo keeps: how many, and their raw size. The footprint lists each file
 * once, so an image placed a hundred times is still one file here.
 */
export function contentStats(assets: Record<string, number>): {
  files: number;
  bytes: number;
} {
  let files = 0;
  let bytes = 0;
  for (const size of Object.values(assets)) {
    files += 1;
    bytes += typeof size === "number" ? clean(size) : 0;
  }
  return { files, bytes };
}

/** The size of every imported file, each counted once. */
export function imagesTotal(assets: Record<string, number>): number {
  return contentStats(assets).bytes;
}
