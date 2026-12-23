import { formatBytes } from "@/lib/format";
import type { StorageSlice } from "@/modules/safety/storage/storage";
import { STORAGE_BAR, STORAGE_LABEL } from "./kinds";

/** Everything stored, as one bar split by kind. */
export default function StorageBar({
  slices,
  className = "",
}: {
  slices: StorageSlice[];
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label="Storage by type"
      className={`bg-muted flex h-2.5 overflow-hidden rounded-full ${className}`}
    >
      {slices.map((slice) =>
        slice.share > 0 ? (
          <span
            key={slice.kind}
            className={STORAGE_BAR[slice.kind]}
            style={{ width: `${slice.share * 100}%` }}
            title={`${STORAGE_LABEL[slice.kind]} ${formatBytes(slice.bytes)}`}
          />
        ) : null,
      )}
    </div>
  );
}
