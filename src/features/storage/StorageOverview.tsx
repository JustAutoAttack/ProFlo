import { Button } from "@/components/ui/button";
import { formatBytes } from "@/features/dashboard/format";
import type { Footprint } from "@/ipc/dashboard";
import StorageBar from "./StorageBar";
import { StorageList } from "./StorageSummary";
import { useStorage } from "./useStorage";

/** Home's glance at storage: the total, one bar, a size for each kind. */
export default function StorageOverview({
  footprint,
  onManage,
}: {
  footprint: Footprint | null;
  onManage?: () => void;
}) {
  const storage = useStorage(footprint);
  const { loaded, breakdown } = storage;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-semibold">Storage</h2>
          <span className="text-base font-semibold tabular-nums">
            {loaded ? formatBytes(breakdown.total) : "…"}
          </span>
        </div>
        {onManage && (
          <Button type="button" variant="outline" size="sm" onClick={onManage}>
            Manage storage
          </Button>
        )}
      </div>
      <StorageBar slices={breakdown.slices} />
      <StorageList storage={storage} />
    </div>
  );
}
