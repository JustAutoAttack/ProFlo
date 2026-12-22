import { formatBytes } from "@/lib/format";
import { STORAGE_KINDS } from "@/modules/safety/storage/storage";
import { STORAGE_LABEL } from "./kinds";
import StorageBar from "./StorageBar";
import StorageSwatch from "./StorageSwatch";
import type { StorageView } from "./useStorage";

/** An icon and a size for each kind. */
export function StorageList({ storage }: { storage: StorageView }) {
  const { loaded, bytes } = storage;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {STORAGE_KINDS.map((kind) => (
        <li
          key={kind}
          className="flex items-center gap-1.5 text-sm tabular-nums"
          title={STORAGE_LABEL[kind]}
        >
          <StorageSwatch kind={kind} size="sm" />
          <span className="sr-only">{STORAGE_LABEL[kind]}</span>
          {loaded ? formatBytes(bytes[kind]) : "…"}
        </li>
      ))}
    </ul>
  );
}

/** The total, one bar, then a size for each kind. */
export default function StorageSummary({ storage }: { storage: StorageView }) {
  const { loaded, breakdown } = storage;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-muted-foreground text-sm">Total</span>
        <span className="text-base font-semibold tabular-nums">
          {loaded ? formatBytes(breakdown.total) : "…"}
        </span>
      </div>
      <StorageBar slices={breakdown.slices} />
      <StorageList storage={storage} />
    </div>
  );
}
