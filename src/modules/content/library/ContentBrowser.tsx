import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Import } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ImageAsset } from "@/domain/canvas/space";
import { addLibraryImages } from "@/ipc/assets";
import { useAssetStore } from "@/stores/library/assets";
import { pushEvent } from "@/stores/ui/feed";
import ContentTile from "./ContentTile";
import {
  CONTENT_FILTERS,
  filterContent,
  type ContentFilter,
} from "./filterContent";

/** Everything imported into the library, whether or not it is placed anywhere. */
export default function ContentBrowser({
  details,
}: {
  /** What to show about the selected item. */
  details?: (asset: ImageAsset) => ReactNode;
}) {
  const assets = useAssetStore((state) => state.assets);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ContentFilter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  // Opening the panel also checks on the live files
  useEffect(() => {
    void useAssetStore
      .getState()
      .load()
      .catch((error) => pushEvent(String(error), "error"));
  }, []);

  const all = useMemo(() => Object.values(assets), [assets]);
  const shown = useMemo(
    () => filterContent(all, query, filter),
    [all, query, filter],
  );
  const chosen = selected === null ? undefined : assets[selected];

  async function importNew() {
    setImporting(true);
    try {
      const result = await addLibraryImages();
      useAssetStore.getState().add(result.assets);
      for (const message of result.failed) pushEvent(message, "error");
    } catch (error) {
      pushEvent(String(error), "error");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="bg-sidebar text-sidebar-foreground flex h-full min-h-0 flex-col text-sm">
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={importing}
          onClick={() => void importNew()}
        >
          <Import className="size-3.5" />
          Import…
        </Button>
        <input
          type="search"
          value={query}
          placeholder="Search content"
          aria-label="Search content"
          className="bg-background h-7 min-w-32 flex-1 rounded border px-2 text-xs"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
        />
        <div role="group" aria-label="Show" className="flex gap-0.5">
          {CONTENT_FILTERS.map((entry) => (
            <Button
              key={entry.id}
              type="button"
              variant={filter === entry.id ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={filter === entry.id}
              onClick={() => setFilter(entry.id)}
            >
              {entry.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {shown.length === 0 ? (
          <p className="text-muted-foreground">
            {all.length === 0
              ? "No content yet. Import images to see them here."
              : "Nothing matches."}
          </p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1">
            {shown.map((asset) => (
              <ContentTile
                key={asset.id}
                asset={asset}
                selected={asset.id === selected}
                onSelect={() => setSelected(asset.id)}
              />
            ))}
          </div>
        )}
      </div>
      {chosen && details && (
        <div className="max-h-[45%] shrink-0 overflow-y-auto border-t p-2">
          <p className="truncate font-medium">{chosen.name}</p>
          <p className="text-muted-foreground text-xs">
            {chosen.width} × {chosen.height}
          </p>
          {details(chosen)}
        </div>
      )}
    </div>
  );
}
